"""ACPAR for Python: sign requests as an agent, or check them at your own gate.

Needs one package:  pip install cryptography

Agent:
    key = load_key("agent-key.json")
    headers = {"X-ACPAR-Proof": sign_request(key, url, "POST", body_bytes)}

Gate:
    gate = Gate("https://api.example.com", allow={"did:acpar:..."})
    did = gate.check(header, method, path_with_query, body_bytes)  # raises AcparError
"""

import base64
import hashlib
import json
import re
import secrets
import threading
import time
from urllib.parse import urlsplit

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

MAX_AGE, MAX_SKEW = 120, 30
_DID = re.compile(r"did:acpar:([0-9a-f]{64})")


class AcparError(Exception):
    pass


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def _unb64(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def canonicalize(value) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)


def _signing_input(payload: dict) -> bytes:
    return b"ACPAR-v1\n" + canonicalize(payload).encode()


def load_key(path: str):
    with open(path, encoding="utf-8") as f:
        data = json.load(f)
    private = Ed25519PrivateKey.from_private_bytes(_unb64(data["privateKeyJwk"]["d"]))
    if data["did"] != "did:acpar:" + private.public_key().public_bytes_raw().hex():
        raise AcparError("Key file is damaged: the two halves do not match.")
    return data["did"], private


def sign_request(key, url: str, method: str = "GET", body: bytes = b"") -> str:
    """`url` must be exactly what you send: already percent-encoded, no default port."""
    did, private = key
    u = urlsplit(url)
    payload = {
        "type": "request",
        "did": did,
        "aud": f"{u.scheme}://{u.netloc}".lower(),
        "method": method.upper(),
        "path": (u.path or "/") + (f"?{u.query}" if u.query else ""),
        "body": hashlib.sha256(body).hexdigest(),
        "iat": int(time.time()),
        "nonce": secrets.token_hex(16),
    }
    signed = {"payload": payload, "sig": private.sign(_signing_input(payload)).hex()}
    return _b64(canonicalize(signed).encode())


class Gate:
    """Allows only the identifiers in `allow`. Replay memory covers this one process."""

    def __init__(self, audience: str, allow, max_nonces: int = 100_000):
        self.audience, self.allow, self.max_nonces = audience, set(allow), max_nonces
        self._seen, self._lock, self._started = {}, threading.Lock(), int(time.time())

    def check(self, header: str, method: str, path: str, body: bytes = b"") -> str:
        try:
            if not header or len(header) > 8192:
                raise AcparError("A signed proof is required.")
            signed = json.loads(_unb64(header))
            p, sig = signed["payload"], bytes.fromhex(signed["sig"])
            match = _DID.fullmatch(p["did"])
            if not match:
                raise AcparError("Not a valid did:acpar identifier.")
            Ed25519PublicKey.from_public_bytes(bytes.fromhex(match[1])).verify(sig, _signing_input(p))
            now = int(time.time())
            expected = {
                "type": "request",
                "aud": self.audience,
                "method": method.upper(),
                "path": path,
                "body": hashlib.sha256(body).hexdigest(),
            }
            for field, value in expected.items():
                if p.get(field) != value:
                    raise AcparError(f'This proof does not match the request: "{field}".')
            if type(p["iat"]) is not int or not now - MAX_AGE <= p["iat"] <= now + MAX_SKEW:
                raise AcparError("This proof has expired or is dated in the future.")
            if not re.fullmatch(r"[0-9a-f]{32}", p["nonce"]):
                raise AcparError("Invalid nonce.")
        except AcparError:
            raise
        except InvalidSignature:
            raise AcparError("Signature is not valid for this identifier.") from None
        except Exception:
            raise AcparError("The proof could not be read.") from None
        if p["did"] not in self.allow:
            raise AcparError("This agent is not permitted.")
        self._claim((p["did"], p["nonce"]), p["iat"], now)
        return p["did"]

    def _claim(self, key, iat, now):
        with self._lock:
            # A restart forgets earlier proofs, so refuse any signed before it.
            if iat < self._started or key in self._seen:
                raise AcparError("This proof was already used.")
            if len(self._seen) >= self.max_nonces:
                self._seen = {k: t for k, t in self._seen.items() if t >= now - MAX_AGE}
                if len(self._seen) >= self.max_nonces:
                    raise AcparError("Too many requests.")
            self._seen[key] = iat
