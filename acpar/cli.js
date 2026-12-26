#!/usr/bin/env node
/** Command-line tool for ACPAR. Run without arguments for help. */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { auditLog, canonicalize, generateKeyFile, isDid, PROOF_HEADER, sha256Hex, signRequest, signStatement, verifySignature, verifyTreeHead } from './core.js';
import { BADGE_HEADER, encodeBadge, signBadge } from './badge.js';
import { startConnector } from './connect.js';
import { checkEvidence, checkSharedEntry, shareEntry } from './evidence.js';
import { encodeMandate, MANDATE_HEADER, mandateId, signMandate } from './mandates.js';
import { DIRECTORY_PATH, keyDirectory, signWebBotAuth, webBotOrigin } from './webbotauth.js';
import { describeColor, readColor, setColor } from '../sentry-node/color.js';
import { EVERYONE, holdIsActive, ownerDecides, readHolds } from '../sentry-node/immune.js';
import { newPhoneCode, readPhones, writePhones } from '../sentry-node/owner.js';
import { findAgent, listAgentKeys, openKeyFile, usbKeyFile } from './usbkey.js';
import { checkWarnings, REASONS, signWarnings } from './warnings.js';
import { checkWitness, signWitness } from './witness.js';

const HELP = `Usage: node acpar/cli.js <command>

  keygen   --out agent-key.json
  usb-key  [--about DID --out agent-key.json]     use a key that stays on a USB key. Alone, it lists the keys it finds
           [--agent PATH]                         where your SSH agent listens, if not at SSH_AUTH_SOCK
  weights  <file or folder>                       fingerprint your model files
  register --key agent-key.json --registry URL --name N --operator O --model M --weights sha256:...
           [--scope a,b] [--token T]              T: a self-hosted node's registration token
  request  --key agent-key.json --url URL [--method POST] [--data '...']
                                                  sign and send one request
  connect  --key agent-key.json --url https://ai.example.com [--port 11435]
                                                  let ordinary apps on this computer use a protected server
                                                  add --web-bot-auth https://your-website to either, to sign that way
                                                  add --mandate mandate.json to either, to send a mandate
                                                  add --badge badge.json to either, to show a badge
  badge    --key guard-key.json --about DID --out badge.json [--hours 24]
                                                  vouch that this guard is watching an agent, for up to 48 hours
  mandate  --key my-key.json --to DID --url https://ai.example.com --paths /api/chat,/api/tags
           --purpose "Weekly report" --out mandate.json [--hours 24] [--delegate 0] [--parent mandate.json]
                                                  sign what an agent may do, where and until when
                                                  --delegate N lets it pass the mandate on N times, never widened
  evidence --data data/evidence [--log-key HEX]   recheck a gate's record of what agents did
           [--entry 5 --out entry.json]           and pack one entry to show someone, without the others
  evidence --check entry.json --log-key HEX       check an entry someone gave you
  directory --key agent-key.json                  print the public key list to publish on your website, for Web Bot Auth
  revoke   --key agent-key.json --registry URL    permanent, and only the key holder can do it
  block    --data data --about DID                shut one agent out of your own gate at once. "--about all" stops everyone
  release  --data data --about DID                let it back in ("all" ends a full stop, and keeps single holds)
  trust    --data data --about DID                let it in and never hold it automatically again. You still can
  blocked  --data data                            list who is on hold and why
  color    [green|yellow|red] --data data [--hours N]
                                                  show or change your gate's alert color. Yellow and red only make it stricter
  add-phone --data data                          print a code that lets one phone or computer approve risky requests
  phones   --data data [--remove ID]              list those devices, or remove one
  report   --key agent-key.json --url https://ai.example.com --about DID --reason REASON
                                                  tell a gate that another agent misbehaved
  warn     --key operator-key.json --feed warnings.json --about DID --reason REASON [--days 30]
                                                  add a warning to the file you publish
  unwarn   --key operator-key.json --feed warnings.json --about DID
  refresh  --key operator-key.json --feed warnings.json     sign the same list again before it expires
  audit    --registry URL [--token T] [--state audit.json] [--witness DID=URL ...]
                                                  recheck the entire public log on this computer
  witness  --key witness-key.json --registry URL --state audit.json --out witness.json
                                                  audit, then sign what you saw for others to compare
`;

// A device id is random and may begin with "-", which would read as another option.
const args = process.argv.slice(2);
const at = args.indexOf('--remove');
if (at >= 0 && args[at + 1]?.startsWith('-') && !args[at + 1].startsWith('--')) args.splice(at, 2, `--remove=${args[at + 1]}`);

const { positionals, values: o } = parseArgs({
  args,
  allowPositionals: true,
  options: {
    witness: { type: 'string', multiple: true },
    ...Object.fromEntries(
    ['out', 'key', 'registry', 'name', 'operator', 'model', 'weights', 'scope', 'token', 'url', 'method', 'data', 'state', 'port', 'web-bot-auth', 'feed', 'about', 'reason', 'days', 'mandate', 'to', 'paths', 'purpose', 'hours', 'delegate', 'parent', 'entry', 'check', 'log-key', 'badge', 'remove', 'agent'].map(
      (n) => [n, { type: 'string' }]
    )
    ),
  },
});

const need = (name) => o[name] || stop(`Missing --${name}.`);
function stop(message) {
  console.error(message);
  process.exit(1);
}
const readKey = () => openKeyFile(JSON.parse(fs.readFileSync(need('key'), 'utf8')));
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
function readMandate() {
  if (o.mandate && o['web-bot-auth']) stop('Use either --mandate or --web-bot-auth.');
  return o.mandate && encodeMandate(readJson(o.mandate));
}
const readBadge = () => (o.badge ? encodeBadge(readJson(o.badge)) : '');
const tokenHeader = () => (o.token ? { Authorization: `Bearer ${o.token}` } : {});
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

async function editFeed(change) {
  const key = await readKey();
  const file = need('feed');
  let list = [];
  if (fs.existsSync(file)) {
    const old = JSON.parse(fs.readFileSync(file, 'utf8'));
    // An expired list may still be renewed, but only if it really is yours.
    if (old.payload?.exp < Date.now() / 1000 ? !(await verifySignature(key.publicKey, old)) : !(await checkWarnings(old, key.did))) {
      stop('That file was not signed by this key.');
    }
    list = old.payload.list;
  }
  const signed = await signWarnings(key, change(list), { days: Number(o.days || 30) });
  fs.writeFileSync(file, `${canonicalize(signed)}\n`);
  const until = new Date(signed.payload.exp * 1000).toISOString().slice(0, 10);
  console.log(`${signed.payload.list.length} warning(s), valid until ${until}. Publish ${file}, for example on your website or GitHub.`);
}

async function loadWitnesses() {
  const list = [];
  for (const item of o.witness || []) {
    const at = item.indexOf('=');
    list.push({ did: item.slice(0, at), signed: await call(item.slice(at + 1)) });
  }
  return list;
}

/** Returns the checked tree head, or null for an empty log. Stops the program on any problem. */
async function runAudit() {
  const state = o.state && fs.existsSync(o.state) ? JSON.parse(fs.readFileSync(o.state, 'utf8')) : null;
  // Witnesses first: anything they saw must already be in the log we fetch next.
  const witnesses = await loadWitnesses();
  const { logKey, treeHead: head } = await call(`${registry()}/api/acpar/ledger`, { headers: tokenHeader() });
  if (!logKey) stop('This registry has no log key, so its log cannot be audited.');
  if (state && state.logKey !== logKey) stop('WARNING: the log key changed since your last audit.');
  const seen = [];
  for (const { did, signed } of witnesses) {
    seen.push({ ...(await checkWitness(signed, did, registry(), logKey)), name: `witness ${did.slice(10, 18)}` });
  }
  if (!head) {
    if (state || seen.length) stop('WARNING: the log is empty, but it was not before.');
    console.log('The log is empty.');
    return null;
  }
  if (!(await verifyTreeHead(head, logKey))) stop('Tree head signature is not valid.');
  const entries = [];
  while (entries.length < head.payload.size) {
    const page = (await call(`${registry()}/api/acpar/entries?start=${entries.length + 1}`, { headers: tokenHeader() })).entries;
    if (!page.length) break;
    entries.push(...page);
  }
  entries.length = Math.min(entries.length, head.payload.size);
  const { size, root, status } = await auditLog(entries, head, logKey, state?.head, seen);
  if (o.state) fs.writeFileSync(o.state, `${JSON.stringify({ logKey, head }, null, 2)}\n`);
  const active = [...status.values()].filter((s) => s === 'active').length;
  console.log(`OK: ${size} entries, ${active} active agents, every signature valid.\nRoot ${root}`);
  if (state) console.log(`History is unchanged since your last audit at ${state.head.payload.size} entries.`);
  for (const w of seen) {
    console.log(`Matches ${w.name}, which saw ${w.size} entries on ${new Date(w.iat * 1000).toISOString().slice(0, 10)}.`);
  }
  return head;
}

function gateData() {
  const data = need('data');
  if (!fs.existsSync(path.join(data, 'log-key.json'))) stop(`${data} is not the DATA_DIR of a gate.`);
  return data;
}

function decide(action) {
  const data = gateData();
  if (o.about === 'all' && action === 'trust') stop('Trust agents one at a time.');
  const about = need('about') === 'all' ? EVERYONE : isDid(o.about) ? o.about : webBotOrigin(o.about);
  ownerDecides(path.join(data, 'blocks.jsonl'), action, about);
  console.log({ hold: 'Shut out', release: 'Released', trust: 'Trusted' }[action] + `: ${o.about}. A running gate applies this within a second.`);
}

const commands = {
  async keygen() {
    const file = await generateKeyFile();
    fs.writeFileSync(need('out'), `${JSON.stringify(file, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    console.log(`${file.did}\nSaved to ${o.out}. Keep it secret and back it up: it cannot be recovered.`);
  },

  async 'usb-key'() {
    const keys = await listAgentKeys(findAgent(o.agent));
    if (!keys.length) stop('Your SSH agent has no Ed25519 key. Is the USB key plugged in?');
    if (!o.about) {
      for (const { did, comment } of keys) console.log(`${did}  ${comment}`);
      console.log('Pick the one on your USB key: add --about DID --out agent-key.json. ACPAR cannot tell which keys are on a device.');
      return;
    }
    if (!keys.some((k) => k.did === o.about)) stop('Your SSH agent does not have that key.');
    // Before asking for a touch.
    if (fs.existsSync(need('out'))) stop(`${o.out} already exists.`);
    const file = usbKeyFile(o.about, o.agent);
    await (await openKeyFile(file)).sign(new TextEncoder().encode('ACPAR key check'));
    fs.writeFileSync(need('out'), `${JSON.stringify(file, null, 2)}\n`, { flag: 'wx' });
    console.log(`${file.did}\nIt signed a test. Saved to ${o.out}, which holds no secret. Use it like any key file.`);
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
    console.log(JSON.stringify(await post(`${registry()}/api/acpar/register`, statement, tokenHeader()), null, 2));
  },

  async directory() {
    console.log(JSON.stringify(await keyDirectory((await readKey()).did), null, 2));
    console.error(`Publish this at https://<your website>${DIRECTORY_PATH}\nIt contains no secrets.`);
  },

  async connect() {
    const origin = new URL(need('url')).origin;
    const key = await readKey();
    const signatureAgent = o['web-bot-auth'] && webBotOrigin(o['web-bot-auth']);
    const server = await startConnector({ key, origin, port: Number(o.port || 11435), signatureAgent, mandate: readMandate(), readBadge });
    console.log(`Connected to ${origin} as ${key.did}\nPoint your apps at http://127.0.0.1:${server.address().port}`);
    await new Promise(() => {}); // Runs until you press Ctrl+C.
  },

  async badge() {
    const signed = await signBadge(await readKey(), { about: need('about'), hours: Number(o.hours || 24) });
    // Replaced in one step, so a running connection never reads half a file.
    fs.writeFileSync(`${need('out')}.new`, `${JSON.stringify(signed, null, 2)}\n`);
    fs.renameSync(`${o.out}.new`, o.out);
    console.log(`Saved to ${o.out}, valid until ${new Date(signed.payload.exp * 1000).toISOString()}.`);
  },

  async mandate() {
    const chain = await signMandate(await readKey(), {
      to: need('to'),
      audience: new URL(need('url')).origin,
      paths: need('paths').split(',').map((s) => s.trim()).filter(Boolean),
      purpose: need('purpose'),
      seconds: Math.round(Number(o.hours || 24) * 3600),
      delegate: Number(o.delegate || 0),
      parent: o.parent ? readJson(o.parent) : [],
    });
    fs.writeFileSync(need('out'), `${JSON.stringify(chain, null, 2)}\n`);
    const until = new Date(chain.at(-1).payload.exp * 1000).toISOString();
    console.log(`Saved to ${o.out}, valid until ${until}. Give it to the agent.\nId, for cancelling it: ${await mandateId(chain.at(-1))}`);
  },

  async evidence() {
    if (o.check) {
      const { entry, signed, headTime } = await checkSharedEntry(readJson(o.check), need('log-key'));
      console.log(JSON.stringify(entry, null, 2));
      console.log(`OK: this entry was in the record the gate signed on ${headTime}.`);
      console.log(signed ? "The agent's own signature confirms it." : "Only the gate vouches for its contents: it holds no agent signature that can be checked here.");
      return;
    }
    const dir = need('data');
    const text = fs.readFileSync(path.join(dir, 'log.jsonl'), 'utf8');
    const leaves = text.slice(0, text.lastIndexOf('\n') + 1).split('\n').slice(0, -1);
    const names = fs.readdirSync(dir).filter((f) => /^head-\d+\.json$/.test(f)).sort();
    const heads = names.map((f) => readJson(path.join(dir, f)));
    const logKey = o['log-key'] || heads[0]?.payload?.log;
    const { size, signed, root } = await checkEvidence(leaves, heads, logKey);
    console.log(`OK: ${size} entries, ${signed} confirmed by the agent's own signature.\nRoot ${root}`);
    if (!heads.length) console.log('Nothing has been timestamped yet, so this cannot show whether the record was rewritten.');
    else {
      console.log(`Matches all ${heads.length} saved head(s), signed by log key ${logKey}.`);
      console.log(`To confirm the date in Bitcoin: ots upgrade ${path.join(dir, names.at(-1))}.ots, then ots verify the same file.`);
    }
    if (o.entry) {
      const number = Number(o.entry);
      const head = heads.find((h) => h.payload.size >= number) || stop('That entry is not covered by a timestamped head yet.');
      fs.writeFileSync(need('out'), `${JSON.stringify(await shareEntry(leaves, number, head), null, 2)}\n`);
      console.log(`Entry ${number} saved to ${o.out}.`);
    }
  },

  async revoke() {
    const statement = await signStatement(await readKey(), 'revoke', registry());
    console.log(JSON.stringify(await post(`${registry()}/api/acpar/revoke`, statement), null, 2));
  },

  async request() {
    const body = o.data || '';
    const method = (o.method || (body ? 'POST' : 'GET')).toUpperCase();
    const request = { url: need('url'), method, body };
    const mandate = readMandate();
    const signed = o['web-bot-auth']
      ? await signWebBotAuth(await readKey(), { ...request, signatureAgent: o['web-bot-auth'] })
      : { [PROOF_HEADER]: await signRequest(await readKey(), { ...request, mandate }), ...(mandate ? { [MANDATE_HEADER]: mandate } : {}) };
    if (o.badge) signed[BADGE_HEADER] = readBadge();
    const res = await fetch(o.url, {
      method,
      headers: { ...signed, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body || undefined,
      redirect: 'manual',
    });
    console.error(`HTTP ${res.status}`);
    process.stdout.write(Buffer.from(await res.arrayBuffer()));
    if (!res.ok) process.exitCode = 1;
  },

  block: async () => decide('hold'),
  release: async () => decide('release'),
  trust: async () => decide('trust'),

  async blocked() {
    const latest = new Map(readHolds(path.join(need('data'), 'blocks.jsonl')).map((e) => [e.about, e]));
    const held = [...latest.values()].filter(holdIsActive);
    if (!held.length) return console.log('Nobody is on hold.');
    for (const e of held) {
      const until = e.until === null ? 'until you release it' : `until ${new Date(e.until * 1000).toISOString()}`;
      console.log(`${e.about === EVERYONE ? 'ALL AGENTS' : e.about}\n  ${until}. Placed by ${e.by}: ${JSON.stringify(e.reason)}`);
    }
  },

  async color() {
    const data = gateData();
    const color = positionals[1];
    if (color) {
      setColor(data, color, o.hours ? { hours: Number(o.hours) } : {});
      console.log('A running gate applies this at once.');
    }
    console.log(describeColor(readColor(data)));
  },

  async 'add-phone'() {
    console.log(`Code: ${newPhoneCode(gateData())}\nOn your phone, open your gate's address followed by /acpar/owner and type this code there within 10 minutes.\nAnyone with this code can become an owner. Never give it to an agent.`);
  },

  async phones() {
    const data = gateData();
    const phones = readPhones(data);
    if (o.remove) {
      if (!phones.some((p) => p.id === o.remove)) stop('There is no device with that id.');
      writePhones(data, phones.filter((p) => p.id !== o.remove));
      return console.log('Removed. It can no longer approve anything.');
    }
    console.log(phones.map((p) => `${p.name}, added ${p.added}\n  ${p.id}`).join('\n') || 'No device is set up.');
  },

  async report() {
    if (!REASONS.includes(need('reason'))) stop(`--reason must be one of: ${REASONS.join(', ')}`);
    const origin = new URL(need('url')).origin;
    const statement = await signStatement(await readKey(), 'report', origin, { about: need('about'), reason: o.reason });
    console.log((await post(`${origin}/api/acpar/report`, statement)).outcome);
  },

  warn: () =>
    editFeed((list) => {
      if (!REASONS.includes(need('reason'))) stop(`--reason must be one of: ${REASONS.join(', ')}`);
      const entry = { about: need('about'), reason: o.reason, since: Math.floor(Date.now() / 1000) };
      return [...list.filter((w) => w.about !== o.about), entry];
    }),
  unwarn: () =>
    editFeed((list) => {
      if (!list.some((w) => w.about === need('about'))) stop('There is no warning about that identifier.');
      return list.filter((w) => w.about !== o.about);
    }),
  refresh: () => editFeed((list) => list),

  async audit() {
    await runAudit();
  },

  async witness() {
    const key = await readKey();
    need('state');
    const head = await runAudit();
    if (!head) return;
    fs.writeFileSync(need('out'), `${canonicalize(await signWitness(key, registry(), head))}\n`);
    console.log(`Signed as ${key.did}. Publish ${o.out} where others can download it.`);
  },
};

const command = commands[positionals[0]];
if (!command) stop(HELP);
await command().catch((err) => stop(`Failed: ${err.message}`));
