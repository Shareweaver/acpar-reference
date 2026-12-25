/**
 * Registry storage for a single self-hosted process: one append-only file, one entry per line.
 * Earlier lines are never rewritten. The whole log is re-checked every time the server starts.
 */

import fs from 'node:fs';
import { appendPeak, leafHash, memoryNonceStore, rootFromPeaks } from '../acpar/core.js';

export function readLines(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  const end = text.lastIndexOf('\n') + 1;
  if (end < text.length) {
    // The last write was cut off by a crash. It was never confirmed to anyone, so drop it.
    console.error(JSON.stringify({ event: 'dropped_unfinished_entry', file }));
    fs.truncateSync(file, Buffer.byteLength(text.slice(0, end)));
  }
  return text.slice(0, end).split('\n').slice(0, -1);
}

/** Adds one line and waits until it is on disk. A failed write leaves the file as it was. */
export function appendLine(file, line) {
  const before = fs.existsSync(file) ? fs.statSync(file).size : 0;
  const fd = fs.openSync(file, 'a', 0o600);
  try {
    fs.writeFileSync(fd, `${line}\n`);
    fs.fsyncSync(fd);
  } catch (err) {
    fs.ftruncateSync(fd, before);
    throw err;
  } finally {
    fs.closeSync(fd);
  }
}

export async function fileStore(file, { claimNonce = memoryNonceStore() } = {}) {
  const agents = new Map();
  const log = [];
  let peaks = [];

  function apply({ profile, ...entry }) {
    const agent = profile
      ? { did: entry.did, created_at: entry.created_at, profile, status: 'active' }
      : { ...agents.get(entry.did), status: 'revoked' };
    agents.set(entry.did, agent);
    log.push(entry);
  }

  for (const line of readLines(file)) {
    // Any damage must stop the server. Skipping a line could erase a revocation.
    const row = JSON.parse(line);
    peaks = await appendPeak(peaks, await leafHash(row.leaf));
    const p = JSON.parse(row.leaf).statement.payload;
    const { name, operator, model, weights, scope } = p;
    const profile = p.type === 'register' ? JSON.stringify({ name, operator, model, weights, scope }) : null;
    const intact =
      row.seq === log.length + 1 &&
      row.did === p.did &&
      row.event_type === p.type &&
      row.profile === profile &&
      row.merkle_root === (await rootFromPeaks(peaks));
    if (!intact) throw new Error(`The ledger was changed or damaged at line ${log.length + 1}: ${file}`);
    apply(row);
  }

  return {
    getAgent: (did) => agents.get(did) || null,
    lastEntry: () => (log.length ? { ...log.at(-1), peaks: JSON.stringify(peaks) } : null),
    append({ peaks: nextPeaks, ...entry }, profile) {
      if (entry.seq !== log.length + 1) return false;
      const row = { ...entry, profile };
      appendLine(file, JSON.stringify(row));
      apply(row);
      peaks = JSON.parse(nextPeaks);
      return true;
    },
    claimNonce,
    stats() {
      const active = [...agents.values()].filter((a) => a.status === 'active').length;
      return { total: agents.size, active, revoked: agents.size - active };
    },
    recent: (limit) => log.slice(-limit).reverse(),
    entries: (start, limit) => log.slice(start - 1, start - 1 + limit),
    leafHashes: (size) => log.slice(0, size).map((e) => e.leaf_hash),
  };
}
