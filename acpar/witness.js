/**
 * Independent witnesses. A witness re-checks a registry's whole log and publishes a signed
 * copy of the tree head it saw. If the registry shows different logs to different people,
 * its log will not match every witness, and the two signed tree heads prove it.
 */

import { AcparError, publicKeyFromDid, signPayload, verifySignature, verifyTreeHead } from './core.js';

export function signWitness(key, registry, head) {
  return signPayload(key, { type: 'witness', did: key.did, registry, iat: Math.floor(Date.now() / 1000), head });
}

/** Returns the tree head that `witnessDid` saw at `registry`. */
export async function checkWitness(signed, witnessDid, registry, logKeyHex) {
  const p = signed?.payload;
  if (p?.type !== 'witness' || p.did !== witnessDid) throw new AcparError('Not a statement from this witness.');
  if (!(await verifySignature(publicKeyFromDid(witnessDid), signed))) throw new AcparError('Witness signature is not valid.');
  if (p.registry !== registry) throw new AcparError('This witness checked a different registry.');
  if (!Number.isSafeInteger(p.iat)) throw new AcparError('The witness statement has no date.');
  if (!(await verifyTreeHead(p.head, logKeyHex))) {
    throw new AcparError('WARNING: the witness saw a log signed with a different key.');
  }
  return { iat: p.iat, size: p.head.payload.size, root: p.head.payload.root };
}
