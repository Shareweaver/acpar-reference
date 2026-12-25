/**
 * Web Bot Auth: lets a gate accept agents that sign requests with the shared internet
 * standard, and lets your own agents sign that way for other people's servers.
 *
 * Follows draft-ietf-webbotauth-httpsig-protocol-01, which uses HTTP Message Signatures
 * (RFC 9421). Only Ed25519 keys are supported. No dependencies: runs in Node.js 20+ and Workers.
 *
 * A signer is identified in one of two ways:
 *   did:acpar:...           its key is that identifier. Nothing is looked up.
 *   https://chatgpt.com     its key is in the list published at that address. Only addresses
 *                           the gate's owner has chosen are ever contacted.
 */

import { AcparError, isDid, MAX_SKEW_SECONDS, publicKeyFromDid, sha256, verifyBytes } from './core.js';

export const DIRECTORY_PATH = '/.well-known/http-message-signatures-directory';
export const DID_HEADER = 'X-ACPAR-DID';
const TAG = 'web-bot-auth';
const MAX_LIFETIME = 24 * 60 * 60;
const MAX_DIRECTORY_BYTES = 64 * 1024;
const MAX_KEYS = 50;
const encoder = new TextEncoder();

function fail(message) {
  throw new AcparError(message);
}

function toBase64(bytes) {
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
}

function toBase64Url(bytes) {
  return toBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function toHex(base64) {
  try {
    return Array.from(atob(base64), (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('');
  } catch {
    return '';
  }
}

function publicJwk(publicKeyHex) {
  const bytes = Uint8Array.from(publicKeyHex.match(/../g), (h) => parseInt(h, 16));
  return { kty: 'OKP', crv: 'Ed25519', x: toBase64Url(bytes) };
}

/** The standard short name for a key (RFC 7638), used as `keyid`. */
export async function keyThumbprint(publicKeyHex) {
  const { crv, kty, x } = publicJwk(publicKeyHex);
  return toBase64Url(await sha256(JSON.stringify({ crv, kty, x })));
}

/** The file an agent's owner publishes at DIRECTORY_PATH on their website. It holds no secrets. */
export async function keyDirectory(did) {
  const publicKey = publicKeyFromDid(did);
  return { keys: [{ ...publicJwk(publicKey), kid: await keyThumbprint(publicKey), use: 'sig' }] };
}

// ------------------------------------------- structured header fields (RFC 9651)

const KEY = /[a-z*][a-z0-9_.*-]*/y;
const STRING = /"(?:[\x20\x21\x23-\x5b\x5d-\x7e]|\\["\\])*"/y;
const BARE_ITEM = /"(?:[\x20\x21\x23-\x5b\x5d-\x7e]|\\["\\])*"|-?\d{1,15}|:[A-Za-z0-9+/=]*:|\?[01]|[A-Za-z*][!#$%&'*+.^_`|~:/0-9A-Za-z-]*/y;

function reader(text) {
  let at = 0;
  return {
    get at() {
      return at;
    },
    done: () => at >= text.length,
    skip(chars) {
      while (at < text.length && chars.includes(text[at])) at++;
    },
    char(c) {
      if (text[at] !== c) return false;
      at++;
      return true;
    },
    take(pattern) {
      pattern.lastIndex = at;
      const match = pattern.exec(text);
      if (!match) fail('A signature header could not be read.');
      at = pattern.lastIndex;
      return match[0];
    },
    slice: (from) => text.slice(from, at),
  };
}

const unquote = (s) => s.slice(1, -1).replace(/\\(["\\])/g, '$1');

function readParams(r) {
  const params = new Map();
  while (r.char(';')) {
    r.skip(' ');
    const name = r.take(KEY);
    if (params.has(name)) fail('A signature header repeats a setting.');
    params.set(name, r.char('=') ? r.take(BARE_ITEM) : '?1');
  }
  return params;
}

/** Reads `a=..., b=...`. Each value is parsed by `readValue`. */
function readDictionary(text, readValue) {
  if (typeof text !== 'string' || text.length > 8192) fail('A signature header is missing or too long.');
  const r = reader(text.trim());
  const members = new Map();
  for (;;) {
    const name = r.take(KEY);
    if (members.has(name)) fail('A signature header repeats a label.');
    if (!r.char('=')) fail('A signature header could not be read.');
    members.set(name, readValue(r));
    r.skip(' \t');
    if (r.done()) return members;
    if (!r.char(',')) fail('A signature header could not be read.');
    r.skip(' \t');
  }
}

function readSignatureInput(r) {
  const from = r.at;
  const components = [];
  if (!r.char('(')) fail('A signature header could not be read.');
  r.skip(' ');
  while (!r.char(')')) {
    const start = r.at;
    const name = unquote(r.take(STRING));
    const params = readParams(r);
    const id = r.slice(start);
    if (components.some((c) => c.id === id)) fail('The signature lists the same part twice.');
    components.push({ name, params, id });
    r.skip(' ');
  }
  const params = readParams(r);
  return { components, params, raw: r.slice(from) };
}

function readItem(r) {
  return { value: r.take(BARE_ITEM), params: readParams(r) };
}

const text = (item) => (item?.startsWith('"') ? unquote(item) : null);
const integer = (item) => (/^\d+$/.test(item ?? '') ? Number(item) : null);

// ---------------------------------------------------------------------- checking

/** Works out what each signed part of the request really was, from the gate's own view of it. */
async function componentValue({ name, params, id }, headers, expected, signatureAgent) {
  if (name === 'signature-agent') {
    if (signatureAgent.id !== id) fail('The signature covers a different Signature-Agent.');
    return signatureAgent.raw;
  }
  if (params.size) fail(`This gate does not support the signed part ${id}.`);
  const [path] = expected.path.split('?');
  switch (name) {
    case '@method':
      return expected.method.toUpperCase();
    case '@authority':
      return new URL(expected.audience).host;
    case '@scheme':
      return new URL(expected.audience).protocol.slice(0, -1);
    case '@target-uri':
      return expected.audience + expected.path;
    case '@request-target':
      return expected.path;
    case '@path':
      return path;
    case '@query':
      return expected.path.slice(path.length) || '?';
    default:
  }
  if (name.startsWith('@') || name !== name.toLowerCase()) fail(`This gate does not support the signed part ${id}.`);
  const value = headers.get(name);
  if (value === null || value === undefined) fail(`The signed header "${name}" is missing.`);
  if (name === 'content-digest') await checkDigest(value, expected.body);
  return value.trim();
}

async function checkDigest(header, body) {
  const digests = readDictionary(header, readItem);
  const given = digests.get('sha-256');
  if (!given) fail('Content-Digest must include sha-256.');
  if (given.value !== `:${toBase64(await sha256(body))}:`) fail('The request body was changed after signing.');
}

/** Finds the signed address in the Signature-Agent header, in its current or older form. */
function readSignatureAgent(header, components) {
  const covered = components.filter((c) => c.name === 'signature-agent');
  if (covered.length !== 1 || !header) fail('The signature must cover Signature-Agent.');
  const { params, id } = covered[0];
  if (!params.size) {
    // Older form, still sent by some large signers: Signature-Agent: "https://example.com"
    const r = reader(header.trim());
    const raw = r.take(STRING);
    if (!r.done()) fail('Signature-Agent could not be read.');
    return { id, raw, url: unquote(raw) };
  }
  const label = text(params.get('key'));
  if (params.size !== 1 || !label) fail(`This gate does not support the signed part ${id}.`);
  const member = readDictionary(header, readItem).get(label);
  if (!member || member.params.size || text(member.value) === null) fail('Signature-Agent could not be read.');
  return { id, raw: member.value, url: text(member.value) };
}

export function hasWebBotAuth(headers) {
  return Boolean(headers.get('signature-input') && headers.get('signature'));
}

/**
 * Checks a request signed with Web Bot Auth.
 *
 * headers:  anything with get(name), such as a Headers object
 * expected: { audience, method, path, body } as the gate received them. Never taken from the agent.
 * resolve:  async ({ keyid, url, did }) => { id, publicKey }, or null for an unknown signer
 * permit, claimNonce: as in checkRequest
 *
 * The standard lets a signature cover as little as the server's name. That is accepted only for
 * GET and HEAD. Anything that can change something, or make a model work, must be signed in full
 * (method, address, body) and can be used once.
 */
export async function checkWebBotAuth(headers, expected, { resolve, permit, claimNonce }) {
  const now = expected.now ?? Math.floor(Date.now() / 1000);
  const inputs = readDictionary(headers.get('signature-input'), readSignatureInput);
  const signatures = readDictionary(headers.get('signature'), readItem);
  if (inputs.size > 4) fail('The request has too many signatures.');

  const candidates = [...inputs].filter(([, input]) => text(input.params.get('tag')) === TAG);
  if (!candidates.length) fail('The request has no "web-bot-auth" signature.');

  for (const [label, { components, params, raw }] of candidates) {
    const keyid = text(params.get('keyid'));
    const agent = readSignatureAgent(headers.get('signature-agent'), components);
    const signer = keyid && (await resolve({ keyid, url: agent.url, did: headers.get(DID_HEADER) }));
    if (!signer) continue;

    const created = integer(params.get('created'));
    const expires = integer(params.get('expires'));
    if (created === null || expires === null) fail('The signature must say when it was made and when it expires.');
    if (created > now + MAX_SKEW_SECONDS) fail('This signature is dated in the future. Check the clocks.');
    if (expires <= now) fail('This signature has expired.');
    if (expires <= created || expires - created > MAX_LIFETIME) fail('A signature may last at most 24 hours.');
    if (params.has('alg') && text(params.get('alg')) !== 'ed25519') fail('Only Ed25519 signatures are supported.');

    const names = new Set(components.map((c) => c.name));
    if (!names.has('@authority') && !names.has('@target-uri')) fail('This signature does not name the server it is for.');
    const nonce = text(params.get('nonce'));
    const readOnly = ['GET', 'HEAD'].includes(expected.method.toUpperCase()) && !expected.body.length;
    if (!readOnly) {
      const wholePath =
        names.has('@target-uri') ||
        names.has('@request-target') ||
        (names.has('@path') && (names.has('@query') || !expected.path.includes('?')));
      if (!names.has('@method') || !wholePath) fail('This request must be signed with its method and full address.');
      if (expected.body.length && !names.has('content-digest')) fail('This request must be signed with Content-Digest.');
      if (!nonce) fail('This request must be signed with a nonce.');
    }

    const lines = [];
    for (const c of components) lines.push(`${c.id}: ${await componentValue(c, headers, expected, agent)}`);
    const base = [...lines, `"@signature-params": ${raw}`].join('\n');
    const signature = toHex(/^:(.*):$/.exec(signatures.get(label)?.value ?? '')?.[1] ?? '');
    if (signature.length !== 128 || !(await verifyBytes(signer.publicKey, signature, encoder.encode(base)))) {
      fail('Signature is not valid for this signer.');
    }
    if (!(await permit(signer.id))) fail('This agent is not permitted.');
    if (nonce !== null && !(await claimNonce(`${signer.id}|wba|${keyid}|${nonce}`, expires + 1, created))) {
      fail('This signature was already used.');
    }
    return { id: signer.id };
  }
  return fail('This signer is not known here.');
}

// ---------------------------------------------------------------- finding a key

/**
 * Finds keys for signers. `agents` lists the addresses you accept, such as https://chatgpt.com.
 * `dids` lists did:acpar identifiers you know. An agent can also name its own in X-ACPAR-DID,
 * which is safe because the key has to match it.
 */
export function webBotResolver({ agents = [], dids = [], onError = () => {}, fetchDirectory = readDirectory } = {}) {
  const directories = new Map(agents.map((agent) => [webBotOrigin(agent), { keys: new Map(), at: 0, tried: 0 }]));
  const known = Promise.all(dids.map(async (did) => [await keyThumbprint(publicKeyFromDid(did)), did])).then((e) => new Map(e));

  async function fromDirectory(origin, keyid) {
    const entry = directories.get(origin);
    const now = Date.now();
    const stale = now - entry.at > 60 * 60 * 1000;
    // A new key may have been published, so look again, but at most once a minute.
    if ((stale || !entry.keys.has(keyid)) && now - entry.tried > 60 * 1000) {
      entry.tried = now;
      entry.pending = fetchDirectory(origin)
        .then((keys) => Object.assign(entry, { keys, at: Date.now() }))
        .catch((err) => onError(origin, err));
    }
    await entry.pending;
    // If the address stops answering, its last known keys work for one day.
    return Date.now() - entry.at < 24 * 60 * 60 * 1000 ? entry.keys.get(keyid) : undefined;
  }

  return async ({ keyid, url, did }) => {
    const mine = (await known).get(keyid);
    if (mine) return { id: mine, publicKey: publicKeyFromDid(mine) };
    if (isDid(did) && (await keyThumbprint(publicKeyFromDid(did))) === keyid) {
      return { id: did, publicKey: publicKeyFromDid(did) };
    }
    const origin = url.replace(/\/$/, '');
    if (!directories.has(origin)) return null;
    const publicKey = await fromDirectory(origin, keyid);
    return publicKey ? { id: origin, publicKey } : null;
  };
}

/** Accepts only a plain address such as https://chatgpt.com, and returns it in one standard form. */
export function webBotOrigin(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    throw new Error(`Not a web address: ${address}`);
  }
  if (url.protocol !== 'https:' || url.pathname !== '/' || url.search || url.hash || url.username) {
    throw new Error(`Use a plain https address, such as https://chatgpt.com, not ${address}`);
  }
  return url.origin;
}

async function readDirectory(origin) {
  const res = await fetch(origin + DIRECTORY_PATH, { signal: AbortSignal.timeout(5000), redirect: 'manual' });
  if (res.status !== 200) throw new Error(`The key list answered with status ${res.status}.`);
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_DIRECTORY_BYTES) throw new Error('The key list is too large.');
    chunks.push(chunk);
  }
  return readKeys(JSON.parse(await new Blob(chunks).text()));
}

/** Returns a Map of thumbprint to public key. Keys of other types are skipped. */
export async function readKeys(directory) {
  if (!Array.isArray(directory?.keys) || directory.keys.length > MAX_KEYS) throw new Error('The key list could not be read.');
  const keys = new Map();
  for (const jwk of directory.keys) {
    if (jwk?.kty !== 'OKP' || jwk.crv !== 'Ed25519' || !/^[A-Za-z0-9_-]{43}$/.test(jwk.x)) continue;
    const publicKey = toHex(jwk.x.replace(/-/g, '+').replace(/_/g, '/') + '=');
    keys.set(await keyThumbprint(publicKey), publicKey);
  }
  return keys;
}

// ----------------------------------------------------------------------- signing

/**
 * Signs one request the Web Bot Auth way and returns the headers to add. `signatureAgent` is
 * your own website, where the file from keyDirectory() is published.
 */
export async function signWebBotAuth(key, { url, method = 'GET', body = '', signatureAgent, lifetime = 60 }) {
  const u = new URL(url);
  const bytes = typeof body === 'string' ? encoder.encode(body) : body;
  const agent = `"${webBotOrigin(signatureAgent)}"`;
  const lines = [
    ['"@method"', method.toUpperCase()],
    ['"@authority"', u.host],
    ['"@path"', u.pathname],
    ['"@query"', u.search || '?'],
    ['"signature-agent";key="sig1"', agent],
  ];
  const headers = { 'Signature-Agent': `sig1=${agent}`, [DID_HEADER]: key.did };
  if (bytes.length) {
    headers['Content-Digest'] = `sha-256=:${toBase64(await sha256(bytes))}:`;
    lines.push(['"content-digest"', headers['Content-Digest']]);
  }
  const created = Math.floor(Date.now() / 1000);
  const nonce = toBase64Url(crypto.getRandomValues(new Uint8Array(32)));
  const params =
    `(${lines.map(([id]) => id).join(' ')});created=${created};expires=${created + lifetime}` +
    `;keyid="${await keyThumbprint(publicKeyFromDid(key.did))}";alg="ed25519";nonce="${nonce}";tag="${TAG}"`;
  const base = [...lines.map(([id, value]) => `${id}: ${value}`), `"@signature-params": ${params}`].join('\n');
  const signature = await crypto.subtle.sign({ name: 'Ed25519' }, key.privateKey, encoder.encode(base));
  headers['Signature-Input'] = `sig1=${params}`;
  headers.Signature = `sig1=:${toBase64(new Uint8Array(signature))}:`;
  return headers;
}
