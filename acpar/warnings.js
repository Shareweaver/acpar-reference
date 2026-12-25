/**
 * Shared warnings: operators tell each other about agents that misbehaved.
 *
 * There is no central list. Each operator signs one small file and hosts it anywhere.
 * Each gate chooses whose files to follow and how many of them must agree.
 */

import { AcparError, isDid, publicKeyFromDid, signPayload, verifySignature } from './core.js';

export const REASONS = ['abuse', 'impersonation', 'spam', 'stolen-key', 'other'];
const DAY = 86_400;
const MAX_DAYS = 90;
const MAX_WARNINGS = 5000;
const MAX_BYTES = 1_000_000;

const now = () => Math.floor(Date.now() / 1000);

/** Signs the operator's complete list. Removing an entry withdraws that warning. */
export function signWarnings(key, list, { days = 30 } = {}) {
  if (!Number.isInteger(days) || days < 1 || days > MAX_DAYS) throw new AcparError(`Choose 1 to ${MAX_DAYS} days.`);
  const iat = now();
  const payload = { type: 'warnings', did: key.did, iat, exp: iat + days * DAY, list };
  checkList(payload);
  return signPayload(key, payload);
}

function checkList({ did, list }) {
  if (!Array.isArray(list) || list.length > MAX_WARNINGS) throw new AcparError('Invalid warning list.');
  const seen = new Set();
  for (const w of list) {
    if (!w || !isDid(w.about) || !REASONS.includes(w.reason) || !Number.isSafeInteger(w.since)) {
      throw new AcparError('Invalid warning.');
    }
    if (w.about === did || seen.has(w.about)) throw new AcparError('A warning is repeated, or is about its own author.');
    seen.add(w.about);
  }
}

/** Returns the payload if `issuer` signed it and it is current. `newerThan` stops an old copy being served again. */
export async function checkWarnings(signed, issuer, newerThan = 0) {
  const p = signed?.payload;
  if (p?.type !== 'warnings' || p.did !== issuer) throw new AcparError('This list is not from the expected operator.');
  if (!(await verifySignature(publicKeyFromDid(issuer), signed))) throw new AcparError('The list has a bad signature.');
  if (!Number.isSafeInteger(p.iat) || !Number.isSafeInteger(p.exp) || p.exp > p.iat + MAX_DAYS * DAY) {
    throw new AcparError('The list has invalid dates.');
  }
  if (p.iat > now() + 300) throw new AcparError('The list is dated in the future.');
  if (p.exp < now()) throw new AcparError('The list has expired.');
  if (p.iat < newerThan) throw new AcparError('The list is older than one already seen.');
  checkList(p);
  return p;
}

async function download(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(5000), redirect: 'manual' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let size = 0;
  const chunks = [];
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(await new Blob(chunks).text());
}

/**
 * feeds:     [{ did, url }] the operators you follow
 * threshold: how many must warn about an agent before it is blocked (default: more than half)
 * ignore:    identifiers you trust regardless of any warning
 *
 * If a feed cannot be loaded, the last good copy is used until it expires. An unreachable
 * feed never blocks anyone, so taking a feed offline cannot shut your gate.
 */
export function followWarnings({ feeds, threshold, ignore = [], refreshSeconds = 300, onError = () => {} }) {
  const issuers = new Set(feeds.map((f) => f.did));
  if (!feeds.length || issuers.size !== feeds.length || !feeds.every((f) => isDid(f.did))) {
    throw new Error('Each warning feed needs its own did:acpar identifier.');
  }
  const needed = threshold ?? Math.floor(feeds.length / 2) + 1;
  if (!Number.isInteger(needed) || needed < 1 || needed > feeds.length) {
    throw new Error('The warning threshold must be between 1 and the number of feeds.');
  }
  const current = new Map();
  let loadedAt = 0;
  let loading = null;

  async function load() {
    await Promise.all(
      feeds.map(async ({ did, url }) => {
        try {
          const p = await checkWarnings(await download(url), did, current.get(did)?.iat);
          current.set(did, { iat: p.iat, exp: p.exp, about: new Map(p.list.map((w) => [w.about, w.reason])) });
        } catch (err) {
          onError(did, err);
        }
      })
    );
    loadedAt = now();
    loading = null;
  }

  /** Returns null, or the list of operators and reasons that led to a block. */
  return async function warningsAbout(did) {
    if (ignore.includes(did)) return null;
    if (now() - loadedAt >= refreshSeconds) loading ??= load();
    if (!loadedAt) await loading;
    const found = [];
    for (const [issuer, feed] of current) {
      if (feed.exp >= now() && feed.about.has(did)) found.push({ issuer, reason: feed.about.get(did) });
    }
    return found.length >= needed ? found : null;
  };
}

export function warningMessage(found) {
  return `Blocked: ${found.length} operator(s) this server follows warned about this agent (${[...new Set(found.map((f) => f.reason))].join(', ')}).`;
}
