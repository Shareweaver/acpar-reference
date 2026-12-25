"""ACPAR for Python: sign requests as an agent, or check them at your own gate.

Needs one package:  pip install cryptography

Agent:
    key = load_key("agent-key.json")
    headers = {"X-ACPAR-Proof": sign_request(key, url, "POST", body_bytes)}
    client = httpx.Client(auth=httpx_auth("agent-key.json"))  # or let httpx sign everything

Gate:
    gate = Gate("https://api.example.com", allow={"did:acpar:..."})
    did = gate.check(header, method, path_with_query, body_bytes)  # raises AcparError
"""

import base64
import contextlib
import hashlib
import json
import re
import secrets
import sqlite3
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


def httpx_auth(key_file: str):
    """Signs every request of an httpx client, which most Python AI libraries accept. Needs httpx.

        httpx.Client(auth=httpx_auth("agent-key.json"))
    """
    import httpx

    key = load_key(key_file)

    class Auth(httpx.Auth):
        requires_request_body = True

        def auth_flow(self, request):
            request.headers["X-ACPAR-Proof"] = sign_request(key, str(request.url), request.method, request.content)
            yield request

    return Auth()


class MemoryNonces:
    """Remembers used proofs in this process. Refuses everything new when full."""

    def __init__(self, limit: int = 100_000, started_at: int = None):
        self._limit, self._seen, self._lock = limit, {}, threading.Lock()
        self._started = int(time.time()) if started_at is None else started_at

    def __call__(self, key: str, expires_at: int) -> bool:
        # A restart forgets earlier proofs, so refuse any dated up to that moment. Hold a proof
        # dated ahead until its time has come, or it could be used again after a restart.
        iat = expires_at - MAX_AGE - 1
        if iat <= self._started:
            return False
        while iat > time.time():
            time.sleep(0.25)
        now = int(time.time())
        with self._lock:
            if key in self._seen:
                return False
            if len(self._seen) >= self._limit:
                self._seen = {k: exp for k, exp in self._seen.items() if exp >= now}
                if len(self._seen) >= self._limit:
                    return False
            self._seen[key] = expires_at
            return True


class SqliteNonces:
    """Remembers used proofs in a file shared by every worker on this machine."""

    def __init__(self, path: str):
        self._path = path
        with self._open() as db:
            db.execute("CREATE TABLE IF NOT EXISTS nonces (key TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)")

    def _open(self):
        return contextlib.closing(sqlite3.connect(self._path, timeout=5, isolation_level=None))

    def __call__(self, key: str, expires_at: int) -> bool:
        with self._open() as db:
            db.execute("DELETE FROM nonces WHERE expires_at < ?", (int(time.time()) - 60,))
            return db.execute("INSERT OR IGNORE INTO nonces VALUES (?, ?)", (key, expires_at)).rowcount == 1


class Gate:
    """Allows only the identifiers in `allow`.

    By default, used proofs are remembered in this one process. If you run several workers,
    pass claim_nonce=SqliteNonces("nonces.db") so a proof used at one is refused by all.
    For several machines, pass your own function: claim_nonce(key: str, expires_at: int) must
    return True only the first time any of them sees that key. In Redis, for example:
        lambda key, exp: bool(redis.set(key, 1, nx=True, exat=exp))
    """

    def __init__(self, audience: str, allow, claim_nonce=None):
        self.audience, self.allow = audience, set(allow)
        self._claim_nonce = claim_nonce or MemoryNonces()

    def check(self, header: str, method: str, path: str, body: bytes = b"") -> str:
        try:
            if not header or len(header) > 8192:
                raise AcparError("A signed proof is required.")
            signed = json.loads(_unb64(header))
            if not re.fullmatch(r"[0-9a-f]{128}", signed["sig"]):
                raise AcparError("Signature is not valid for this identifier.")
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
        if self._claim_nonce(f'{p["did"]}|{p["nonce"]}', p["iat"] + MAX_AGE + 1) is not True:
            raise AcparError("This proof was already used.")
        return p["did"]
