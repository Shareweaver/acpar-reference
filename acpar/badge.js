/**
 * Badges: a guard vouches that it is watching an agent.
 *
 * A badge is a promise by whoever signed it, not proof. Anyone can sign one for themselves, so
 * it counts only if the owner of the gate chose to believe that signer. It never lets an agent
 * in by itself, and it runs out within two days unless the guard keeps renewing it.
 */

import { AcparError, canonicalize, decodeProof, isDid, MAX_SKEW_SECONDS, publicKeyFromDid, signPayload, toBase64Url, verifySignature } from './core.js';

export const BADGE_HEADER = 'X-ACPAR-Badge';
export const MAX_BADGE_HOURS = 48;
const FIELDS = ['type', 'did', 'about', 'iat', 'exp'];

const nowSeconds = () => Math.floor(Date.now() / 1000);

export const encodeBadge = (signed) => toBase64Url(canonicalize(signed));

/** `key` is the guard's. `about` is the agent it watches. */
export function signBadge(key, { about, hours = 24 }) {
  if (!isDid(about)) throw new AcparError('A badge needs the did:acpar identifier of the agent.');
  if (about === key.did) throw new AcparError('A guard cannot vouch for itself.');
  if (!(hours > 0 && hours <= MAX_BADGE_HOURS)) throw new AcparError(`A badge can last up to ${MAX_BADGE_HOURS} hours.`);
  const iat = nowSeconds();
  return signPayload(key, { type: 'badge', did: key.did, about, iat, exp: iat + Math.max(1, Math.round(hours * 3600)) });
}

/** Returns who vouched for `agent`. `issuers` are the only signers that count. */
export async function checkBadge(header, agent, { issuers, now = nowSeconds() }) {
  const fail = (message) => {
    throw new AcparError(message);
  };
  if (typeof header !== 'string' || !header) fail('This server only deals with agents that carry a badge from a guard it knows.');
  const signed = decodeProof(header);
  const p = signed?.payload;
  if (p?.type !== 'badge' || Object.keys(p).length !== FIELDS.length || !FIELDS.every((f) => f in p)) fail('The badge could not be read.');
  if (!issuers.includes(p.did)) fail('This badge was not signed by a guard this server knows.');
  if (p.about !== agent || p.about === p.did) fail('This badge belongs to a different agent.');
  if (!Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) || p.exp <= p.iat || p.exp - p.iat > MAX_BADGE_HOURS * 3600) fail('The badge has invalid dates.');
  if (p.iat > now + MAX_SKEW_SECONDS) fail('This badge is dated in the future. Check the clocks.');
  if (p.exp <= now) fail('This badge has expired.');
  if (!(await verifySignature(publicKeyFromDid(p.did), signed))) fail('The badge signature is not valid.');
  return p.did;
}
