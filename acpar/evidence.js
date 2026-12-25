/**
 * Evidence: a private record of what each agent asked for and what the gate decided.
 *
 * Every entry is a leaf in a Merkle tree, so one 32-byte root stands for the whole record.
 * Only the hash of a signed head containing that root is ever sent out, to be timestamped in Bitcoin. Agents' own
 * signatures are kept, so an entry can be checked by someone who does not trust the gate.
 */

import {
  AcparError, appendPeak, decodeProof, inclusionProof, leafHash, publicKeyFromDid, rootFromPeaks, signPayload,
  verifyInclusion, verifySignature,
} from './core.js';
import { checkMandate } from './mandates.js';

function fail(message) {
  throw new AcparError(message);
}

export function signEvidenceHead(logKey, { size, root }) {
  return signPayload(logKey, { type: 'evidence-head', log: logKey.publicKey, size, root, time: new Date().toISOString() });
}

export async function checkEvidenceHead(head, logKeyHex) {
  const p = head?.payload;
  if (p?.type !== 'evidence-head' || p.log !== logKeyHex || !Number.isSafeInteger(p.size) || p.size < 1) fail('Not a head from this gate.');
  if (!(await verifySignature(logKeyHex, head))) fail('The head signature is not valid.');
  return p;
}

/**
 * Re-checks one entry using only what is inside it. Returns the entry and whether the
 * agent's own signature confirms it.
 */
export async function checkEntry(leaf) {
  const e = JSON.parse(leaf);
  if (e.type !== 'decision' || e.decision !== 'ALLOW' || !e.proof) return { entry: e, signed: false };
  const signed = decodeProof(e.proof);
  const p = signed.payload;
  if (!(await verifySignature(publicKeyFromDid(p.did), signed))) fail("The agent's signature is not valid.");
  if (p.type !== 'request' || p.did !== e.signer || p.aud !== e.aud || p.method !== e.method || p.path !== e.path || p.body !== e.body) {
    fail('The entry does not match what the agent signed.');
  }
  const at = Math.floor(Date.parse(e.time) / 1000);
  if (!(Math.abs(at - p.iat) <= 300)) fail('The entry time does not match the time the agent signed.');
  if (e.mandate || p.mandate) {
    const issuer = decodeProof(e.mandate)[0]?.payload?.did;
    // The gate checks the mandate up to 30 seconds before it writes the entry, because it holds
    // proofs dated ahead. A mandate that ran out in between was still valid when it was used.
    const ends = Math.min(...decodeProof(e.mandate).map((m) => m.payload.exp));
    await checkMandate(e.mandate, p, { issuers: [issuer], now: Math.max(at - 35, Math.min(at, ends - 1)) });
  }
  return { entry: e, signed: true };
}

/** Re-checks a whole record against signed heads saved earlier. */
export async function checkEvidence(leaves, heads, logKeyHex) {
  const expected = new Map();
  for (const head of heads) {
    const { size, root } = await checkEvidenceHead(head, logKeyHex);
    if (expected.has(size) && expected.get(size) !== root) fail(`Two different heads were signed for ${size} entries.`);
    expected.set(size, root);
  }
  let peaks = [];
  let signed = 0;
  for (let i = 0; i < leaves.length; i++) {
    try {
      if ((await checkEntry(leaves[i])).signed) signed++;
    } catch (err) {
      fail(`Entry ${i + 1}: ${err.message}`);
    }
    peaks = await appendPeak(peaks, await leafHash(leaves[i]));
    const root = expected.get(i + 1);
    if (root && root !== (await rootFromPeaks(peaks))) fail(`THE RECORD WAS CHANGED: it does not match the head saved at ${i + 1} entries.`);
    expected.delete(i + 1);
  }
  if (expected.size) fail('THE RECORD WAS CUT: a saved head covers more entries than the record has.');
  return { size: leaves.length, signed, root: await rootFromPeaks(peaks) };
}

/** Packs one entry so it can be proven to someone without showing them any other entry. */
export async function shareEntry(leaves, number, head) {
  const { size } = head.payload;
  if (!Number.isSafeInteger(number) || number < 1 || number > size || size > leaves.length) fail('That head does not cover this entry.');
  const hashes = [];
  for (const leaf of leaves.slice(0, size)) hashes.push(await leafHash(leaf));
  return { format: 'acpar-evidence-v1', leaf: leaves[number - 1], index: number - 1, proof: await inclusionProof(hashes, number - 1), head };
}

export async function checkSharedEntry(shared, logKeyHex) {
  if (shared?.format !== 'acpar-evidence-v1' || typeof shared.leaf !== 'string' || !Array.isArray(shared.proof)) fail('Not a shared entry.');
  const { size, root, time } = await checkEvidenceHead(shared.head, logKeyHex);
  const leaf = await leafHash(shared.leaf);
  if (!(await verifyInclusion({ leaf, index: shared.index, size, proof: shared.proof, root }))) fail('This entry is not in that record.');
  return { ...(await checkEntry(shared.leaf)), headTime: time };
}
