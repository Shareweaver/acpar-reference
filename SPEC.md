# ACPAR v1

ACPAR lets a server owner ask an outside AI agent to prove which agent it is. This document has everything needed to write a compatible version. "Must" marks a requirement. To check your version, run it against the [test vectors](test-vectors/README.md).

## Identifiers

An identifier is `did:acpar:` followed by the 64 lowercase hex characters of an Ed25519 public key (RFC 8032). Whoever creates the key creates the identifier. Nobody issues it, and no lookup is needed to check a signature. Losing the key loses the identifier.

## Signed statements

```json
{ "payload": { "...": "..." }, "sig": "<128 lowercase hex characters>" }
```

The signature covers the ASCII bytes `ACPAR-v1`, one newline byte (`0x0A`), and then the canonical JSON of `payload` in UTF-8.

Canonical JSON has no whitespace, object keys sorted by byte value, and strings escaped as in JavaScript's `JSON.stringify`. Keys must match `[A-Za-z0-9_-]+`. Numbers must be integers from -(2^53 - 1) to 2^53 - 1. Strings must be valid Unicode.

Every agent payload has:

| Field | Meaning |
| --- | --- |
| `type` | `request`, `register` or `revoke` |
| `did` | the signer |
| `aud` | origin of the server this is for, such as `https://ai.example.com` |
| `iat` | signing time in whole Unix seconds |
| `nonce` | 32 random lowercase hex characters |

## Requests

A `request` payload also has `method` (uppercase), `path` (path and query exactly as sent) and `body` (lowercase hex SHA-256 of the body bytes, including when the body is empty).

Send the signed statement as unpadded base64url in the `X-ACPAR-Proof` header.

A gate must refuse the request unless all of these are true:

1. `type` is `request`, and `aud` is the gate's own configured origin.
2. `iat` is at most 120 seconds old and at most 30 seconds ahead.
3. The signature is valid for the key inside `did`.
4. `method`, `path` and `body` match the request that arrived.
5. The gate's own rules permit `did`.
6. This `did` and `nonce` pair has not been accepted before. The gate must remember it until the proof expires. After losing that memory, it must refuse every proof that could have been accepted before, including one dated ahead by a fast clock. A simple way is to hold such a proof until its `iat` has passed before accepting it.

A gate must take the expected values from its own configuration and the actual request, never from the agent. If any check cannot be completed, it must refuse.

## Mandates (optional)

A mandate says what one agent may do at one server. It is a list of 1 to 4 signed statements, each with exactly these fields:

| Field | Meaning |
| --- | --- |
| `type` | `mandate` |
| `did`, `to` | who grants it, and who receives it |
| `aud` | origin of the server |
| `paths` | 1 to 32 exact paths, without a query, `%`, `\`, `//` or dot segments |
| `purpose` | 1 to 200 characters. Recorded, not enforced |
| `delegate` | 0 to 3: how many more times it may be passed on |
| `iat`, `exp` | start and end in Unix seconds, at most 7 days apart |
| `nonce` | 32 random lowercase hex characters |

The list is sent as canonical JSON in unpadded base64url in the `X-ACPAR-Mandate` header, at most 8,192 characters. The `request` payload must then have a `mandate` field: the lowercase hex SHA-256 of that header value.

A gate that requires mandates must refuse the request unless all of these are true:

1. The first statement was signed by an identifier the gate's owner chose.
2. Every statement has a valid signature, names this gate in `aud`, is not dated more than 30 seconds ahead, and has not expired.
3. Each later statement was signed by the previous `to`. Its `delegate` is smaller, its `exp` is no later, and its `paths` are all in the previous list.
4. The last `to` is the agent that signed the request, and the last `paths` include the request's path.
5. The request's `mandate` field matches the header.
6. No statement has been cancelled, and no signer in the list is revoked. A statement's id is the SHA-256 of its canonical JSON, including `sig`.

## Web Bot Auth requests

A gate may also accept requests signed with Web Bot Auth, as described in [draft-ietf-webbotauth-httpsig-protocol-01](https://datatracker.ietf.org/doc/draft-ietf-webbotauth-httpsig-protocol/), which builds on HTTP Message Signatures (RFC 9421). It is an unfinished standard and may change. The gate uses it only when `X-ACPAR-Proof` is absent.

An `Ed25519` key has the same bytes in both systems, so one key serves both. The signer is found in one of these ways:

- **By identifier.** `keyid` is the key's RFC 7638 thumbprint. If it matches a `did:acpar` identifier the gate already permits, or the one the agent names in `X-ACPAR-DID`, the signer is that identifier. All the usual rules apply, including revocation and warnings. Nothing is looked up at the agent's website.
- **By address.** If `Signature-Agent` is an address that the gate's owner has listed, the key is taken from `/.well-known/http-message-signatures-directory` there. No other address is ever contacted.

The draft allows a signature that covers only the server's name. This gate is stricter:

1. The signature must have the tag `web-bot-auth`, cover `@authority` or `@target-uri`, cover its `Signature-Agent`, and last no more than 24 hours.
2. `GET` and `HEAD` requests without a body need nothing more.
3. Every other request must also cover `@method`, the whole path and query, and `content-digest` (SHA-256) if there is a body. It must carry a `nonce`.
4. A `nonce` works once.

`@method`, `@authority`, `@scheme`, `@target-uri`, `@request-target`, `@path`, `@query` and plain header fields are supported. A signature that covers anything else is refused.

## Registries (optional)

A registry is a public list of identifiers. Being listed means only that someone holding the key asked to be listed. It says nothing about good behavior.

`register` adds `name`, `operator`, `model`, `weights` (`sha256:` and 64 hex characters) and `scope` (up to 8 strings). All are self-declared, and `scope` is not enforced by this software. `revoke` adds nothing. It is permanent, and only the key holder can sign it.

### Log

Each accepted statement becomes one log entry. Its leaf text is the canonical JSON of `{"statement": <signed statement>, "time": <ISO 8601 time>}`. Leaves and nodes are hashed as in RFC 6962: SHA-256 of `0x00` and the leaf text, or of `0x01`, the left hash and the right hash.

A tree head is a signed statement made with the registry's log key:

```json
{ "type": "tree-head", "log": "<log public key>", "size": 4, "root": "<hex>", "time": "<ISO 8601>" }
```

### API

| Call | Purpose |
| --- | --- |
| `POST /api/acpar/register` | body: signed statement |
| `POST /api/acpar/revoke` | body: signed statement |
| `POST /api/acpar/verify` | body: `proof`, `audience`, `method`, `path`, `bodySha256` and any `mandate`. Returns 200 `ALLOW` or 403 `BLOCK` |
| `GET /api/acpar/resolve?did=` | status and self-declared details |
| `GET /api/acpar/ledger` | totals, log key, tree head and latest entries |
| `GET /api/acpar/entries?start=1` | 100 entries at a time |
| `GET /api/acpar/inclusion?seq=1` | Merkle proof for one entry |
| `GET /api/acpar/anchor` | latest OpenTimestamps submission (Cloudflare version only) |

The self-hosted gate keeps this private unless its owner sets `PUBLIC_REGISTRY=1`: calls other than `register`, `revoke` and `report` then need the owner's token as a bearer token. `register` always does there.

`verify` is for testing and for gates that share one registry. Other gates should check signatures themselves with `acpar/gate.js` or `acpar/acpar.py`.

## Evidence (optional)

A gate can keep a private log of its own. Each leaf is canonical JSON, hashed as in the registry log, with a `time`, a random `salt` and a `type`:

- `decision`: `aud`, `method`, `path`, `body` (hash) and `decision`. `ALLOW` adds `signer`, the exact `proof` and any `mandate`. For Web Bot Auth it adds `signature` and `signatureInput` instead of `proof`. `BLOCK` adds `reason` and a fixed `code`, and `signer` and `proof` if the agent's signature on that request was checked.
- `result`: `for` (number of the decision), `status`, `body` (hash of the answer) and `complete`.
- An `ALLOW` that the owner approved also has `approval`: `id`, `device`, and the WebAuthn `authenticatorData`, `clientDataJSON` and `signature`. The challenge is the SHA-256 of the canonical JSON of `{"type": "approve", "id", "signer", "aud", "method", "path", "body"}`.
- A `command` is something the owner did from their phone: `id`, `text` (the sentence they confirmed) and `approval` with `device` and the same three WebAuthn fields. The challenge is the SHA-256 of the canonical JSON of `{"type": "command", "id", "text"}`. It is written before the command runs.
- `hold`: `about`, `by`, `reason`, `at` and `until` (`null`: until the owner releases it).
- `report`: `reporter`, `about`, `reason` and the signed `statement`.
- `refusals-not-kept`: `count`. A gate may limit how many refusals it records, but must record every `ALLOW` before acting on it.

A head is `{ "type": "evidence-head", "log": "<log public key>", "size": 4, "root": "<hex>", "time": "<ISO 8601>" }`, signed with the log key. The SHA-256 of the signed head's canonical JSON is what gets timestamped.

A shared entry is `{ "format": "acpar-evidence-v1", "leaf", "index", "proof", "head" }`, where `proof` is the RFC 6962 inclusion proof.

## Witnesses (optional)

A witness re-checks a registry's whole log and publishes `{ "type": "witness", "did": "<witness>", "registry": "<origin>", "iat": 1798156800, "head": <signed tree head> }`, signed with the witness's own key.

An auditor downloads witness statements first and the log second. The log must be at least as long as each witnessed head, and must have the same root at that size. If not, the registry has shown different logs to different people, and the two signed tree heads are evidence.

## Shared warnings (optional)

An operator can publish one signed statement listing agents that misbehaved. It can be hosted anywhere as a plain file:

```json
{ "type": "warnings", "did": "<operator>", "iat": 1798156800, "exp": 1800748800,
  "list": [{ "about": "<agent did>", "reason": "spam", "since": 1798156000 }] }
```

`reason` is `abuse`, `impersonation`, `spam`, `stolen-key` or `other`. The list is always complete, so removing an entry withdraws it. `exp` is at most 90 days after `iat`. A list holds at most 5,000 entries, with no repeats and none about its author.

A gate follows lists only from operators its owner chose. It must check the signature against the identifier it was configured with, refuse expired lists, and refuse a list older than one it has already accepted. The owner sets how many operators must agree, and can exempt any agent. If a list cannot be loaded, the gate keeps using the last good copy until that expires.

## Reports (optional)

An agent can tell a gate that another agent misbehaved, with `POST /api/acpar/report`. The body is a signed statement of type `report` with the five usual fields, plus `about` (the other agent's identifier) and `reason` (the same words as in shared warnings). Nothing else is allowed in it.

A gate accepts reports only from identifiers its owner chose, and each `nonce` once. A single report must not shut an agent out, unless its owner chose the sender as a guard. A hold that rests on reports must end by itself and must never apply to a mandate issuer. A refused report has a `code`: `not-a-reporter`, `reporter-on-hold`, `invalid-report`, `too-many` or `already-used`. An accepted one has an `outcome`: `on-hold`, `already-on-hold`, `noted`, `protected` or `limit-reached`. The last three stop nobody.

## Badges (optional)

A badge is a signed statement by a guard that it is watching an agent, with exactly these fields: `type` (`badge`), `did` (the guard), `about` (the agent), `iat` and `exp`, at most 48 hours apart. It is sent as canonical JSON in unpadded base64url in the `X-ACPAR-Badge` header.

A gate that asks for badges must refuse the request unless the badge has a valid signature, was signed by a guard the gate's owner chose, names the agent that signed the request, is not dated more than 30 seconds ahead, and has not expired. A badge must never replace the gate's other rules.

## Model fingerprints

`weights` is the SHA-256 of the canonical JSON of `[[<relative path>, <SHA-256 of the file>], ...]`, sorted by path. For a single file, the path is its file name.
