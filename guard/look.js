/** Collects facts about this computer. Read-only: it changes nothing and contacts only this computer. */

import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const MAX_ANSWER = 20_000_000;
const FIRST_READ = 5_000_000;
const CHUNK = 5_000_000;

const sha256 = (data) => crypto.createHash('sha256').update(data).digest('hex');

/** The guard looks after its own server only, so it refuses addresses that belong to anyone else. */
export function ownAddress(text) {
  const url = new URL(text);
  const host = url.hostname;
  const own = host === 'localhost' || host === '[::1]' || /^127(\.\d+){3}$/.test(host);
  if (!/^https?:$/.test(url.protocol) || !own) throw new Error(`${text} is not on this computer. Run the guard on the server it protects.`);
  return url.origin;
}

async function getJson(url, ms = 10_000) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), redirect: 'manual' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let size = 0;
  const chunks = [];
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_ANSWER) throw new Error('too large');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

export async function lookAtOllama(origin) {
  try {
    const { version } = await getJson(`${origin}/api/version`);
    const { models } = await getJson(`${origin}/api/tags`);
    const list = Object.create(null);
    for (const m of models || []) {
      const name = String(m.model || m.name);
      list[name] = { digest: String(m.digest), cloud: Boolean(m.remote_host || m.remote_model) || /[:-]cloud$/.test(name) };
    }
    return { ollama: /^\d+\.\d+\.\d+/.exec(version)?.[0] || null, models: list };
  } catch {
    return { ollama: null, models: null };
  }
}

/** Tries Ollama's port on this computer's own network addresses, as a neighbor on the network would. */
export async function findExposed(origin, addresses = ownNetworkAddresses()) {
  const port = new URL(origin).port || 80;
  const tried = await Promise.all(
    addresses.map(async (a) => {
      const at = `${a.includes(':') ? `[${a}]` : a}:${port}`;
      try {
        return (await getJson(`http://${at}/api/version`, 2000)).version ? at : null;
      } catch {
        return null;
      }
    })
  );
  return tried.filter(Boolean);
}

export function ownNetworkAddresses() {
  return Object.values(os.networkInterfaces()).flat().filter((i) => !i.internal && !i.address.startsWith('fe80')).map((i) => i.address);
}

/** Files that intruders change to get back in, according to reports about Ollama servers. */
export function sensitiveFiles() {
  const keys = path.join(os.homedir(), '.ssh', 'authorized_keys');
  if (process.platform === 'win32') return [keys, path.join(process.env.ProgramData || 'C:\\ProgramData', 'ssh', 'administrators_authorized_keys')];
  if (process.platform === 'darwin') return [keys];
  const unit = '/etc/systemd/system/ollama.service';
  return [keys, '/root/.ssh/authorized_keys', '/etc/ld.so.preload', unit, `${unit}.d/override.conf`, '/etc/passwd', '/etc/crontab'];
}

/** Fingerprints only. The contents are never stored or shown. */
export function lookAtFiles(files) {
  const seen = {};
  const unreadable = [];
  for (const file of new Set(files)) {
    try {
      seen[file] = sha256(fs.readFileSync(file));
    } catch (err) {
      if (err.code === 'ENOENT' || err.code === 'ENOTDIR') seen[file] = 'absent';
      else unreadable.push(file);
    }
  }
  return { files: seen, unreadable };
}

/**
 * Reads what the gate added to its record since `mark`. Calls `use` with complete lines only.
 * Returns the new mark, whether what was read before has been cut or rewritten, and whether
 * reading is stuck on a line too long to be the gate's.
 */
export function readRecord(file, mark, use) {
  const fd = fs.openSync(file, 'r');
  try {
    const { size } = fs.fstatSync(fd);
    const read = (from, length) => {
      const buffer = Buffer.alloc(length);
      return buffer.subarray(0, fs.readSync(fd, buffer, 0, length, from));
    };
    let at = mark?.at ?? Math.max(0, size - FIRST_READ);
    let tail = mark?.tail || null;
    const changed = Boolean(mark) && (size < mark.at || (tail && sha256(read(mark.at - tail.length, tail.length)) !== tail.hash));
    if (changed) {
      at = 0;
      tail = null;
    }
    let skip = !mark && at > 0; // The first line may be cut in half.
    let stuck = false;
    while (at < size) {
      const chunk = read(at, Math.min(CHUNK, size - at));
      const end = chunk.lastIndexOf(10) + 1;
      if (!end) {
        stuck = chunk.length === CHUNK;
        break;
      }
      const lines = chunk.subarray(0, end).toString('utf8').split('\n').slice(0, -1);
      use(skip ? lines.slice(1) : lines);
      skip = false;
      at += end;
      const length = Math.min(end, 1000);
      tail = { length, hash: sha256(chunk.subarray(end - length, end)) };
    }
    return { mark: { at, tail }, changed, stuck };
  } finally {
    fs.closeSync(fd);
  }
}
