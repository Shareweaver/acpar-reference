#!/usr/bin/env node
/** Command-line tool for ACPAR. Run without arguments for help. */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { auditLog, canonicalize, generateKeyFile, loadKeyFile, PROOF_HEADER, sha256Hex, signRequest, signStatement, verifyTreeHead } from './core.js';

const HELP = `Usage: node acpar/cli.js <command>

  keygen   --out agent-key.json
  weights  <file or folder>                       fingerprint your model files
  register --key agent-key.json --registry URL --name N --operator O --model M --weights sha256:...
           [--scope a,b] [--token T]              T: a self-hosted node's registration token
  request  --key agent-key.json --url URL [--method POST] [--data '...']
                                                  sign and send one request
  revoke   --key agent-key.json --registry URL    permanent, and only the key holder can do it
  audit    --registry URL [--state audit.json]    recheck the entire public log on this computer
`;

const { positionals, values: o } = parseArgs({
  allowPositionals: true,
  options: Object.fromEntries(
    ['out', 'key', 'registry', 'name', 'operator', 'model', 'weights', 'scope', 'token', 'url', 'method', 'data', 'state'].map(
      (n) => [n, { type: 'string' }]
    )
  ),
});

const need = (name) => o[name] || stop(`Missing --${name}.`);
function stop(message) {
  console.error(message);
  process.exit(1);
}
const readKey = () => loadKeyFile(JSON.parse(fs.readFileSync(need('key'), 'utf8')));
const registry = () => new URL(need('registry')).origin;

async function call(url, options) {
  const res = await fetch(url, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) stop(`HTTP ${res.status}: ${data.error || data.reason || 'request failed'}`);
  return data;
}
const post = (url, body, headers = {}) =>
  call(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });

async function hashFile(file) {
  const hash = crypto.createHash('sha256');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  return hash.digest('hex');
}

function listFiles(root) {
  if (fs.statSync(root).isFile()) return [[path.basename(root), root]];
  return fs
    .readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => path.join(e.parentPath, e.name))
    .map((f) => [path.relative(root, f).split(path.sep).join('/'), f])
    .sort(([a], [b]) => (a < b ? -1 : 1));
}

const commands = {
  async keygen() {
    const file = await generateKeyFile();
    fs.writeFileSync(need('out'), `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    console.log(`${file.did}\nSaved to ${o.out}. Keep it secret and back it up: it cannot be recovered.`);
  },

  async weights() {
    const files = [];
    for (const [name, file] of listFiles(positionals[1] || stop('Name a file or folder.'))) {
      files.push([name, await hashFile(file)]);
    }
    if (!files.length) stop('No files found.');
    console.log(`sha256:${await sha256Hex(canonicalize(files))}`);
  },

  async register() {
    const key = await readKey();
    const statement = await signStatement(key, 'register', registry(), {
      name: need('name'),
      operator: need('operator'),
      model: need('model'),
      weights: need('weights'),
      scope: (o.scope || '').split(',').map((s) => s.trim()).filter(Boolean),
    });
    const headers = o.token ? { Authorization: `Bearer ${o.token}` } : {};
    console.log(JSON.stringify(await post(`${registry()}/api/acpar/register`, statement, headers), null, 2));
  },

  async revoke() {
    const statement = await signStatement(await readKey(), 'revoke', registry());
    console.log(JSON.stringify(await post(`${registry()}/api/acpar/revoke`, statement), null, 2));
  },

  async request() {
    const body = o.data || '';
    const method = (o.method || (body ? 'POST' : 'GET')).toUpperCase();
    const proof = await signRequest(await readKey(), { url: need('url'), method, body });
    const res = await fetch(o.url, {
      method,
      headers: { [PROOF_HEADER]: proof, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body || undefined,
      redirect: 'manual',
    });
    console.error(`HTTP ${res.status}`);
    process.stdout.write(Buffer.from(await res.arrayBuffer()));
    if (!res.ok) process.exitCode = 1;
  },

  async audit() {
    const state = o.state && fs.existsSync(o.state) ? JSON.parse(fs.readFileSync(o.state, 'utf8')) : null;
    const ledger = await call(`${registry()}/api/acpar/ledger`);
    if (!ledger.logKey) stop('This registry has no log key, so its log cannot be audited.');
    if (state && state.logKey !== ledger.logKey) stop('WARNING: the log key changed since your last audit.');
    if (!ledger.treeHead) {
      if (state) stop('WARNING: the log is empty, but it was not at your last audit.');
      return console.log('The log is empty.');
    }
    const head = ledger.treeHead;
    if (!(await verifyTreeHead(head, ledger.logKey))) stop('Tree head signature is not valid.');
    const entries = [];
    while (entries.length < head.payload.size) {
      const page = (await call(`${registry()}/api/acpar/entries?start=${entries.length + 1}`)).entries;
      if (!page.length) break;
      entries.push(...page);
    }
    entries.length = Math.min(entries.length, head.payload.size);
    const { size, root, status } = await auditLog(entries, head, ledger.logKey, state?.head);
    if (o.state) fs.writeFileSync(o.state, `${JSON.stringify({ logKey: ledger.logKey, head }, null, 2)}\n`);
    const active = [...status.values()].filter((s) => s === 'active').length;
    console.log(`OK: ${size} entries, ${active} active agents, every signature valid.\nRoot ${root}`);
    if (state) console.log(`History is unchanged since your last audit at ${state.head.payload.size} entries.`);
  },
};

const command = commands[positionals[0]];
if (!command) stop(HELP);
await command().catch((err) => stop(`Failed: ${err.message}`));
