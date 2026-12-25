/**
 * ACPAR core: identities, signed statements and the Merkle log.
 *
 * No dependencies. Uses only WebCrypto, so the same file runs in browsers,
 * Cloudflare Workers and Node.js 20+. See SPEC.md for the wire format.
 *
 * An identifier IS the agent's Ed25519 public key: did:acpar:<64 lowercase hex>.
 * Anyone can therefore check a signature offline, without asking a registry.
 */

export const DID_PREFIX = 'did:acpar:';
export const PROOF_HEADER = 'X-ACPAR-Proof';
export const MAX_AGE_SECONDS = 120;
export const MAX_SKEW_SECONDS = 30;

const DID_RE = /^did:acpar:([0-9a-f]{64})$/;
const HEX64_RE = /^[0-9a-f]{64}$/;
const SIG_RE = /^[0-9a-f]{128}$/;
const NONCE_RE = /^[0-9a-f]{32}$/;
const encoder = new TextEncoder();

export class AcparError extends Error {}

function fail(message) {
  throw new AcparError(message);
}

// ---------------------------------------------------------------- encoding

export function bytesToHex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function hexToBytes(hex) {
  if (typeof hex !== 'string' || !/^([0-9a-f]{2})*$/.test(hex)) fail('Invalid hex.');
  return Uint8Array.from(hex.match(/../g) || [], (h) => parseInt(h, 16));
}

export function toBase64Url(text) {
  let binary = '';
  for (const b of encoder.encode(text)) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text) {
  const binary = atob(text.replace(/-/g, '+').replace(/_/g, '/'));
  return new TextDecoder('utf-8', { fatal: true }).decode(
    Uint8Array.from(binary, (c) => c.charCodeAt(0))
  );
}

function concat(...parts) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

/** JSON with sorted ASCII keys, no whitespace, and integers only. */
export function canonicalize(value) {
  if (value === null || typeof value === 'boolean') return JSON.stringify(value);
  if (typeof value === 'string') {
    if (!value.isWellFormed?.() && /[\ud800-\udfff]/.test(value.replace(/[\ud800-\udbff][\udc00-\udfff]/g, ''))) {
      fail('Strings must be valid Unicode.');
    }
    return JSON.stringify(value);
  }
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) fail('Numbers must be safe integers.');
    return String(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    if (keys.some((k) => !/^[A-Za-z0-9_-]+$/.test(k))) fail('Unsupported object key.');
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
  }
  return fail('Unsupported value.');
}

export async function sha256(data) {
  const bytes = typeof data === 'string' ? encoder.encode(data) : data;
  return new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
}

export async function sha256Hex(data) {
  return bytesToHex(await sha256(data));
}

// -------------------------------------------------------------------- keys

export function isDid(did) {
  return typeof did === 'string' && DID_RE.test(did);
}

export function publicKeyFromDid(did) {
  const match = typeof did === 'string' ? DID_RE.exec(did) : null;
  if (!match) fail('Not a valid did:acpar identifier.');
  return match[1];
}

/** Creates a key file. `privateKeyJwk` is the secret: never send it anywhere. */
export async function generateKeyFile() {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const publicKey = bytesToHex(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
  const { kty, crv, x, d } = await crypto.subtle.exportKey('jwk', pair.privateKey);
  return {
    format: 'acpar-key-v1',
    warning: 'SECRET. Anyone with this file can act as this agent.',
    did: DID_PREFIX + publicKey,
    privateKeyJwk: { kty, crv, x, d },
  };
}

/** Loads a key file and checks that its private and public halves match. */
export async function loadKeyFile(file) {
  if (!file || file.format !== 'acpar-key-v1' || !file.privateKeyJwk) fail('Not an ACPAR key file.');
  const publicKey = publicKeyFromDid(file.did);
  const { kty, crv, x, d } = file.privateKeyJwk;
  const privateKey = await crypto.subtle.importKey('jwk', { kty, crv, x, d }, { name: 'Ed25519' }, false, ['sign']);
  const probe = encoder.encode('ACPAR key check');
  const sig = bytesToHex(
    new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, privateKey, probe))
  );
  if (!(await verifyBytes(publicKey, sig, probe))) fail('Key file is damaged: the two halves do not match.');
  return { did: file.did, publicKey, privateKey };
}

export async function verifyBytes(publicKeyHex, sigHex, bytes) {
  try {
    const key = await crypto.subtle.importKey('raw', hexToBytes(publicKeyHex), { name: 'Ed25519' }, false, ['verify']);
    return await crypto.subtle.verify({ name: 'Ed25519' }, key, hexToBytes(sigHex), bytes);
  } catch {
    return false;
  }
}

// ------------------------------------------------------- signed statements

function signingInput(payload) {
  return encoder.encode(`ACPAR-v1\n${canonicalize(payload)}`);
}

/** Signs with a key from `loadKeyFile`, or with one that signs elsewhere, such as on a USB key (`key.sign`). */
export async function signBytes(key, bytes) {
  if (key.sign) return key.sign(bytes);
  return new Uint8Array(await crypto.subtle.sign({ name: 'Ed25519' }, key.privateKey, bytes));
}

export async function signPayload(key, payload) {
  return { payload, sig: bytesToHex(await signBytes(key, signingInput(payload))) };
}

export async function verifySignature(publicKeyHex, signed) {
  if (!signed || typeof signed.payload !== 'object' || !signed.payload || !SIG_RE.test(signed.sig)) return false;
  return verifyBytes(publicKeyHex, signed.sig, signingInput(signed.payload));
}

function nowSeconds() {
  return Math.floor(Date.now() / 1000);
}

function randomNonce() {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(16)));
}

/** Signs a statement to a registry or gate: type is "register", "revoke" or "report". */
export function signStatement(key, type, audience, fields = {}) {
  return signPayload(key, { ...fields, type, did: key.did, aud: audience, iat: nowSeconds(), nonce: randomNonce() });
}

/** Checks type, audience, freshness and signature. Throws AcparError if any fails. */
export async function checkStatement(signed, { type, audiences, now = nowSeconds() }) {
  const p = signed?.payload;
  if (!p || typeof p !== 'object') fail('A signed proof is required.');
  const publicKey = publicKeyFromDid(p.did);
  if (p.type !== type) fail(`Expected a "${type}" statement.`);
  if (!audiences.includes(p.aud)) fail('This proof was signed for a different server.');
  if (!Number.isSafeInteger(p.iat)) fail('Missing signing time.');
  if (p.iat < now - MAX_AGE_SECONDS) fail('This proof has expired.');
  if (p.iat > now + MAX_SKEW_SECONDS) fail('This proof is dated in the future. Check the clocks.');
  if (!NONCE_RE.test(p.nonce)) fail('Invalid nonce.');
  if (!(await verifySignature(publicKey, signed))) fail('Signature is not valid for this identifier.');
  return p;
}

/**
 * Signs one HTTP request. Send the result in the X-ACPAR-Proof header.
 * `mandate` is the X-ACPAR-Mandate value sent with it, if any.
 */
export async function signRequest(key, { url, method = 'GET', body = '', mandate = '' }) {
  const u = new URL(url);
  const signed = await signPayload(key, {
    type: 'request',
    did: key.did,
    aud: u.origin,
    method: method.toUpperCase(),
    path: u.pathname + u.search,
    body: await sha256Hex(body),
    ...(mandate ? { mandate: await sha256Hex(mandate) } : {}),
    iat: nowSeconds(),
    nonce: randomNonce(),
  });
  return toBase64Url(canonicalize(signed));
}

export function decodeProof(proof) {
  if (proof && typeof proof === 'object') return proof;
  if (typeof proof !== 'string' || !proof || proof.length > 8192) fail('A signed proof is required.');
  try {
    return JSON.parse(fromBase64Url(proof));
  } catch {
    return fail('The proof could not be read.');
  }
}

/**
 * Checks a request proof against the request that actually arrived.
 * `permit(did, payload)` decides whether this agent may pass. It runs before the proof is
 * recorded as used, so strangers cannot fill up the replay store.
 * `claimNonce(key, expiresAt, signedAt)` must return true only the first time it sees a key.
 */
export async function checkRequest(proof, expected, { permit, claimNonce }) {
  for (const field of ['audience', 'method', 'path', 'bodySha256']) {
    if (typeof expected[field] !== 'string' || !expected[field]) fail(`The gate must supply "${field}".`);
  }
  const p = await checkStatement(decodeProof(proof), {
    type: 'request',
    audiences: [expected.audience],
    now: expected.now,
  });
  if (p.method !== expected.method.toUpperCase()) fail('This proof was signed for a different method.');
  if (p.path !== expected.path) fail('This proof was signed for a different path.');
  if (p.body !== expected.bodySha256) fail('The request body was changed after signing.');
  if (!(await permit(p.did, p))) fail('This agent is not permitted.');
  if (!(await claimNonce(`${p.did}|${p.nonce}`, p.iat + MAX_AGE_SECONDS + 1, p.iat))) fail('This proof was already used.');
  return p;
}

/** Replay protection for a single process. Fails closed when full. */
export function memoryNonceStore({ max = 100_000, startedAt = nowSeconds() } = {}) {
  const seen = new Map();
  return async (key, expiresAt, iat = expiresAt - MAX_AGE_SECONDS - 1) => {
    // A restart forgets earlier nonces, so refuse proofs dated up to that moment. An agent
    // with a fast clock can date a proof ahead, so hold it until its own time has come.
    // Otherwise it could be used now and again after a restart.
    if (iat <= startedAt || seen.has(key)) return false;
    while (iat > nowSeconds()) await new Promise((r) => setTimeout(r, 250));
    const now = nowSeconds();
    if (seen.has(key)) return false;
    if (seen.size >= max) {
      for (const [k, exp] of seen) if (exp < now) seen.delete(k);
      if (seen.size >= max) return false;
    }
    seen.set(key, expiresAt);
    return true;
  };
}

// ------------------------------------------------- Merkle log (RFC 6962)

export async function leafHash(leafText) {
  return bytesToHex(await sha256(concat(new Uint8Array([0]), encoder.encode(leafText))));
}

async function nodeHash(left, right) {
  return bytesToHex(await sha256(concat(new Uint8Array([1]), hexToBytes(left), hexToBytes(right))));
}

/** Appends to the list of complete subtrees, so a new root needs O(log n) work. */
export async function appendPeak(peaks, leaf) {
  const next = [...peaks, [1, leaf]];
  while (next.length > 1 && next.at(-1)[0] === next.at(-2)[0]) {
    const [size, right] = next.pop();
    const [, left] = next.pop();
    next.push([size * 2, await nodeHash(left, right)]);
  }
  return next;
}

export async function rootFromPeaks(peaks) {
  if (!peaks.length) return sha256Hex('');
  let root = peaks.at(-1)[1];
  for (let i = peaks.length - 2; i >= 0; i--) root = await nodeHash(peaks[i][1], root);
  return root;
}

export async function merkleRoot(leaves) {
  let peaks = [];
  for (const leaf of leaves) peaks = await appendPeak(peaks, leaf);
  return rootFromPeaks(peaks);
}

function split(n) {
  let k = 1;
  while (k * 2 < n) k *= 2;
  return k;
}

/** Proof that leaf `index` (0-based) is in the tree over `leaves`. */
export async function inclusionProof(leaves, index) {
  if (leaves.length <= 1) return [];
  const k = split(leaves.length);
  return index < k
    ? [...(await inclusionProof(leaves.slice(0, k), index)), await merkleRoot(leaves.slice(k))]
    : [...(await inclusionProof(leaves.slice(k), index - k)), await merkleRoot(leaves.slice(0, k))];
}

export async function verifyInclusion({ leaf, index, size, proof, root }) {
  if (!Number.isSafeInteger(index) || index < 0 || index >= size || !proof.every((h) => HEX64_RE.test(h))) return false;
  let fn = index;
  let sn = size - 1;
  let hash = leaf;
  for (const p of proof) {
    if (sn === 0) return false;
    if (fn % 2 === 1 || fn === sn) {
      hash = await nodeHash(p, hash);
      while (fn % 2 === 0 && fn !== 0) {
        fn = Math.floor(fn / 2);
        sn = Math.floor(sn / 2);
      }
    } else {
      hash = await nodeHash(hash, p);
    }
    fn = Math.floor(fn / 2);
    sn = Math.floor(sn / 2);
  }
  return sn === 0 && hash === root;
}

/** Checks that `signed` is a tree head issued by the log key `logKeyHex`. */
export async function verifyTreeHead(signed, logKeyHex) {
  return signed?.payload?.type === 'tree-head' && signed.payload.log === logKeyHex && verifySignature(logKeyHex, signed);
}

/**
 * Rebuilds the log from its public entries. Checks every agent signature, every
 * leaf and the root. `previous` is an older tree head you saved: passing it proves
 * the operator has not rewritten history since then. `seen` lists tree heads reported by
 * witnesses, as { size, root, name }: a mismatch means people are being shown different logs.
 */
export async function auditLog(entries, head, logKeyHex, previous = null, seen = []) {
  if (!(await verifyTreeHead(head, logKeyHex))) fail('Tree head signature is not valid.');
  if (previous && !(await verifyTreeHead(previous, logKeyHex))) fail('Saved tree head was signed by a different log key.');
  const { size, root } = head.payload;
  if (previous && previous.payload.size > size) fail('The log has shrunk since your saved tree head.');
  const ahead = seen.find((w) => w.size > size);
  if (ahead) fail(`SPLIT LOG: ${ahead.name} saw ${ahead.size} entries, but you were shown only ${size}.`);
  if (entries.length !== size) fail('The log is missing entries.');
  const status = new Map();
  let peaks = [];
  const checkPrevious = async (n) => {
    if (previous && previous.payload.size === n && (await rootFromPeaks(peaks)) !== previous.payload.root) {
      fail('HISTORY WAS REWRITTEN: the log does not match your saved tree head.');
    }
    for (const w of seen) {
      if (w.size === n && w.root !== (await rootFromPeaks(peaks))) {
        fail(`SPLIT LOG: ${w.name} saw a different log at entry ${n}.`);
      }
    }
  };
  await checkPrevious(0);
  for (let i = 0; i < entries.length; i++) {
    const { statement } = JSON.parse(entries[i].leaf);
    const p = statement.payload;
    if (!(await verifySignature(publicKeyFromDid(p.did), statement))) fail(`Entry ${i + 1}: bad agent signature.`);
    const valid = p.type === 'register' ? !status.has(p.did) : p.type === 'revoke' && status.get(p.did) === 'active';
    if (!valid) fail(`Entry ${i + 1}: "${p.type}" is not allowed here.`);
    status.set(p.did, p.type === 'register' ? 'active' : 'revoked');
    peaks = await appendPeak(peaks, await leafHash(entries[i].leaf));
    await checkPrevious(i + 1);
  }
  if ((await rootFromPeaks(peaks)) !== root) fail('The entries do not produce the signed root.');
  return { size, root, status };
}
