/** Keeps the evidence record on disk and, if asked, timestamps its root in Bitcoin. */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { appendPeak, canonicalize, leafHash, rootFromPeaks, sha256 } from '../acpar/core.js';
import { checkEvidenceHead, signEvidenceHead } from '../acpar/evidence.js';
import { stamp } from '../acpar/ots.js';
import { appendLine, readLines } from './store.js';

const MAX_REFUSALS_PER_MINUTE = 60;

export const headFiles = (dir) => fs.readdirSync(dir).filter((f) => /^head-\d+\.json$/.test(f)).sort();

export async function openEvidence({ dir, logKey, stampHours = 0, calendars }) {
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const file = path.join(dir, 'log.jsonl');
  const heads = new Map();
  let lastHead = null;
  for (const name of headFiles(dir)) {
    lastHead = await checkEvidenceHead(JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')), logKey.publicKey);
    heads.set(lastHead.size, lastHead.root);
  }

  let peaks = [];
  let size = 0;
  for (const leaf of readLines(file)) {
    peaks = await appendPeak(peaks, await leafHash(leaf));
    size++;
    if (heads.has(size) && heads.get(size) !== (await rootFromPeaks(peaks))) {
      throw new Error(`The evidence record was changed before entry ${size}: ${file}`);
    }
  }
  if (lastHead && lastHead.size > size) throw new Error(`The evidence record is missing entries: ${file}`);

  // One write at a time, so entries keep their order.
  let queue = Promise.resolve();
  const inOrder = (job) => {
    const done = queue.then(job);
    queue = done.catch(() => {});
    return done;
  };

  /** Resolves to the entry number once it is safely on disk. */
  const add = (entry) =>
    inOrder(async () => {
      // The salt stops anyone guessing an entry from its hash.
      const leaf = canonicalize({ ...entry, time: new Date().toISOString(), salt: crypto.randomBytes(16).toString('hex') });
      const next = await appendPeak(peaks, await leafHash(leaf));
      appendLine(file, leaf);
      peaks = next;
      return ++size;
    });

  // Strangers can cause refusals for free, so only some are kept in full and the rest are counted.
  // Refusals signed by an agent you let in have their own allowance, so a flood from strangers cannot hide them.
  let minute = 0;
  let kept = { signed: 0, unsigned: 0 };
  let skipped = 0;
  const flushSkipped = async () => {
    const count = skipped;
    skipped = 0;
    if (count) await add({ type: 'refusals-not-kept', count });
  };
  async function addRefusal(entry) {
    const now = Math.floor(Date.now() / 60_000);
    if (now !== minute) {
      minute = now;
      kept = { signed: 0, unsigned: 0 };
      await flushSkipped();
    }
    const kind = entry.signer ? 'signed' : 'unsigned';
    if (kept[kind] >= MAX_REFUSALS_PER_MINUTE) {
      skipped++;
      return null;
    }
    kept[kind]++;
    return add(entry);
  }

  let stamping = false;
  async function stampNow() {
    if (stamping) return;
    stamping = true;
    try {
      await flushSkipped();
      const now = await inOrder(async () => ({ size, root: await rootFromPeaks(peaks) }));
      if (!now.size || now.size === lastHead?.size) return;
      const head = await signEvidenceHead(logKey, now);
      const text = canonicalize(head);
      const result = await stamp(await sha256(text), calendars);
      if (!result) throw new Error('No OpenTimestamps calendar could be reached.');
      const name = path.join(dir, `head-${String(now.size).padStart(12, '0')}.json`);
      fs.writeFileSync(`${name}.ots`, result.ots, { mode: 0o600 });
      fs.writeFileSync(name, text, { mode: 0o600 });
      lastHead = head.payload;
      console.log(JSON.stringify({ event: 'evidence_stamped', entries: now.size, calendar: result.calendar }));
    } catch (err) {
      console.error(JSON.stringify({ event: 'evidence_stamp_failed', error: String(err) }));
    } finally {
      stamping = false;
    }
  }

  if (stampHours) {
    const every = stampHours * 3_600_000;
    const due = () => !lastHead || Date.now() - Date.parse(lastHead.time) >= every;
    setInterval(() => due() && stampNow(), Math.min(every, 600_000)).unref();
  }
  return { add, addRefusal, stampNow };
}
