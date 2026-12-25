/** Registry storage in one JSON file, for a single self-hosted process. */

import fs from 'node:fs';
import { memoryNonceStore } from '../acpar/core.js';

export function fileStore(file) {
  // A damaged ledger must stop the server. Starting empty would erase revocations.
  const data = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : { version: 1, agents: {}, log: [] };
  if (data.version !== 1 || !Array.isArray(data.log) || !data.agents) throw new Error(`Unrecognised ledger file: ${file}`);
  const publicEntry = ({ peaks, ...rest }) => rest;
  const getAgent = (did) => (Object.hasOwn(data.agents, did) ? data.agents[did] : null);

  return {
    getAgent,
    lastEntry: () => data.log.at(-1) || null,
    append(entry, profile) {
      if (entry.seq !== data.log.length + 1) return false;
      const agent = profile
        ? { did: entry.did, created_at: entry.created_at, profile, status: 'active' }
        : { ...getAgent(entry.did), status: 'revoked' };
      const next = { version: 1, agents: { ...data.agents, [entry.did]: agent }, log: [...data.log, entry] };
      const tmp = `${file}.tmp`;
      const fd = fs.openSync(tmp, 'w', 0o600);
      fs.writeSync(fd, JSON.stringify(next));
      fs.fsyncSync(fd);
      fs.closeSync(fd);
      fs.renameSync(tmp, file);
      data.agents = next.agents;
      data.log = next.log;
      return true;
    },
    claimNonce: memoryNonceStore(),
    stats() {
      const all = Object.values(data.agents);
      const active = all.filter((a) => a.status === 'active').length;
      return { total: all.length, active, revoked: all.length - active };
    },
    recent: (limit) => data.log.slice(-limit).reverse().map(publicEntry),
    entries: (start, limit) => data.log.slice(start - 1, start - 1 + limit).map(publicEntry),
    leafHashes: (size) => data.log.slice(0, size).map((e) => e.leaf_hash),
  };
}
