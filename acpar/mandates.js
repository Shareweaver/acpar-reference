/**
 * Mandates: signed permission slips. A person or organization signs what an agent may do,
 * where and until when. If they allow it, the agent can pass part of that permission on to
 * another agent, but never more than it was given.
 *
 * A mandate is sent as a list, starting with the person's own statement. See SPEC.md.
 */

import { AcparError, canonicalize, decodeProof, isDid, MAX_SKEW_SECONDS, publicKeyFromDid, sha256Hex, signPayload, toBase64Url, verifySignature } from './core.js';

export const MANDATE_HEADER = 'X-ACPAR-Mandate';
export const MAX_MANDATE_SECONDS = 7 * 86_400;
const MAX_LINKS = 4;
const FIELDS = ['type', 'did', 'to', 'aud', 'paths', 'purpose', 'delegate', 'iat', 'exp', 'nonce'];

function fail(message) {
  throw new AcparError(message);
}

const isPlainPath = (p) => typeof p === 'string' && p.length <= 200 && /^\/[^?#%\\\s]*$/.test(p) && !/\/\/|\/\.\.?(\/|$)/.test(p);

/** The short name of one statement, used to cancel it and everything passed on from it. */
export const mandateId = (signed) => sha256Hex(canonicalize(signed));

export const encodeMandate = (chain) => toBase64Url(canonicalize(chain));

/** Checks everything about one statement except who may issue it. */
async function checkLink(signed, { audience, now }) {
  const p = signed?.payload;
  if (!p || typeof p !== 'object' || p.type !== 'mandate') fail('The mandate could not be read.');
  if (Object.keys(p).length !== FIELDS.length || !FIELDS.every((f) => f in p)) fail('The mandate has missing or unknown fields.');
  if (!isDid(p.did) || !isDid(p.to)) fail('The mandate has an invalid identifier.');
  if (p.aud !== audience) fail('This mandate is for a different server.');
  if (!Array.isArray(p.paths) || !p.paths.length || p.paths.length > 32 || !p.paths.every(isPlainPath)) {
    fail('A mandate must list 1 to 32 plain paths.');
  }
  if (typeof p.purpose !== 'string' || !p.purpose.trim() || p.purpose.length > 200) fail('A mandate needs a purpose of 1 to 200 characters.');
  if (!Number.isInteger(p.delegate) || p.delegate < 0 || p.delegate >= MAX_LINKS) fail('"delegate" must be 0 to 3.');
  if (!Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) || p.exp <= p.iat || p.exp - p.iat > MAX_MANDATE_SECONDS) {
    fail('A mandate must last no more than 7 days.');
  }
  if (typeof p.nonce !== 'string' || !/^[0-9a-f]{32}$/.test(p.nonce)) fail('Invalid nonce.');
  if (p.iat > now + MAX_SKEW_SECONDS) fail('This mandate is dated in the future. Check the clocks.');
  if (p.exp <= now) fail('This mandate has expired.');
  if (!(await verifySignature(publicKeyFromDid(p.did), signed))) fail('A mandate signature is not valid.');
  return p;
}

/** Checks a whole chain. Returns its payloads, first issuer first. */
async function checkChain(chain, { audience, now }) {
  if (!Array.isArray(chain) || !chain.length || chain.length > MAX_LINKS) fail('The mandate could not be read.');
  const links = [];
  for (const signed of chain) {
    const p = await checkLink(signed, { audience, now });
    const parent = links.at(-1);
    if (parent) {
      if (p.did !== parent.to) fail('This mandate was passed on by someone who did not hold it.');
      if (p.delegate >= parent.delegate) fail('This mandate may not be passed on that far.');
      if (p.exp > parent.exp) fail('A passed-on mandate cannot last longer than the original.');
      if (!p.paths.every((path) => parent.paths.includes(path))) fail('A passed-on mandate cannot allow more than the original.');
    }
    links.push(p);
  }
  return links;
}

const nowSeconds = () => Math.floor(Date.now() / 1000);

/** Signs a mandate. Give `parent` (a chain addressed to this key) to pass part of it on. */
export async function signMandate(key, { to, audience, paths, purpose, seconds = 86_400, delegate = 0, parent = [] }) {
  const iat = nowSeconds();
  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
  const limit = parent.at(-1)?.payload.exp ?? Infinity;
  const payload = { type: 'mandate', did: key.did, to, aud: audience, paths, purpose, delegate, iat, exp: Math.min(iat + seconds, limit), nonce };
  const chain = [...parent, await signPayload(key, payload)];
  await checkChain(chain, { audience, now: iat });
  if (encodeMandate(chain).length > 8192) fail('This mandate is too long to send. List fewer paths.');
  return chain;
}

/**
 * Checks a mandate against one request.
 * `header` is the exact X-ACPAR-Mandate value, `request` the payload of the agent's checked proof.
 * `issuers` are the only identifiers whose mandates count. `isCancelled(id)` is optional.
 */
export async function checkMandate(header, request, { issuers, isCancelled, now = nowSeconds() }) {
  if (typeof header !== 'string' || !header) fail('This server needs a signed mandate.');
  if (request.mandate !== (await sha256Hex(header))) fail('The agent did not sign for this mandate.');
  const chain = decodeProof(header);
  const links = await checkChain(chain, { audience: request.aud, now });
  if (!issuers.includes(links[0].did)) fail('This mandate was not issued by anyone this server trusts.');
  if (links.at(-1).to !== request.did) fail('This mandate was given to a different agent.');
  if (!links.at(-1).paths.includes(request.path.split('?')[0])) {
    throw Object.assign(new AcparError('The mandate does not cover this path.'), { outsideMandate: true });
  }
  for (const signed of chain) {
    if (await isCancelled?.(await mandateId(signed))) fail('This mandate was cancelled.');
  }
  return links;
}
