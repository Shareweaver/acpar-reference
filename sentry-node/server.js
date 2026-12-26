#!/usr/bin/env node
/**
 * Self-hosted ACPAR gate and registry. No npm packages.
 *
 * With no settings it makes no outbound connections at all. See README.md.
 * Alerts you turn on from your phone go out through that phone's maker, encrypted. See push.js.
 *
 *   PORT, HOST              where to listen (default 127.0.0.1:8788)
 *   DATA_DIR                ledger, log key and registration token (default ./data)
 *   SECURITY_LEVEL          1 turns on the full set of protections for a home server with private information,
 *                           and refuses to start with settings that would undo them. See SECURITY_LEVELS.md
 *   PUBLIC_URL              the address agents use, e.g. https://ai.example.com
 *   PROTECT_URL             forward permitted requests here, e.g. http://127.0.0.1:11434 for Ollama
 *   ALLOW_DIDS              agents you permit without registering them, separated by commas
 *   ALLOW_WEB_BOTS          also permit agents that sign with Web Bot Auth and publish their keys at these
 *                           addresses, e.g. https://chatgpt.com, separated by commas
 *   ALLOW_PATHS             the only paths agents may use, separated by commas (default: the usual paths for
 *                           using models, not for deleting or replacing them). "all" opens every path
 *   APPROVE_PATHS           paths that need your OK on a separate device each time, separated by commas,
 *                           e.g. /api/pull,/api/delete. Set the device up with: node acpar/cli.js add-phone
 *   OWNER_URL               another address your own page opens at, e.g. https://my-pc.my-net.ts.net. Turns the page
 *                           on without APPROVE_PATHS. Agents keep using PUBLIC_URL
 *   AGENT_NAMES             your own names for agents, shown on that page: my-laptop=did:acpar:..., separated by commas
 *   NOTIFY_URL              an address to send a short, fixed message to when something waits for you or an
 *                           agent was put on hold, e.g. https://ntfy.sh/<a long random name>
 *   PUBLIC_REGISTRY         1 lets anyone read this gate's list of registered agents and use its verify call.
 *                           Other gates that name this one in UPSTREAM_REGISTRY_URL need it
 *   UPSTREAM_REGISTRY_URL   also accept agents that this registry lists as active
 *   WARNING_FEEDS           operators whose warnings you follow: did:acpar:...=https://..., separated by commas
 *   WARNING_THRESHOLD       how many of them must agree before an agent is blocked (default: more than half)
 *   WARNING_IGNORE          identifiers you trust despite any warning, separated by commas
 *   MANDATE_ISSUERS         people or organizations whose signed mandates you accept, separated by commas.
 *                           Every request then needs one, and registration no longer lets an agent in.
 *                           Cancel one by adding its id as a line in DATA_DIR/cancelled-mandates.txt
 *   EVIDENCE                1 keeps a private, tamper-evident record of every decision in DATA_DIR/evidence
 *   BITCOIN_STAMP_HOURS     how often to timestamp that record in Bitcoin, e.g. 24 (default: never).
 *                           Sends one 32-byte hash to a public OpenTimestamps server, nothing else
 *   OTS_CALENDARS           use these OpenTimestamps servers instead, separated by commas
 *   MAX_PER_MINUTE          signed requests one agent may make per minute (default: no limit; 120 at level 1)
 *   GUARDS                  your own watcher agents. One report from a guard puts an agent on hold for 24 hours
 *   REPORTERS               agents whose signed reports count together, separated by commas
 *   REPORTS_NEEDED          how many reporters must agree (default: more than half, never fewer than 2)
 *   BADGE_ISSUERS           guards whose badges you believe, separated by commas. Every request then also needs one
 *                           A guard may also turn this server yellow, never red. See SECURITY_LEVELS.md
 *   MAX_BODY_MB             largest request body (default 10)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { BADGE_HEADER } from '../acpar/badge.js';
import { AcparError, checkStatement, decodeProof, generateKeyFile, isDid, loadKeyFile, PROOF_HEADER, sha256Hex } from '../acpar/core.js';
import { forward, readBody } from '../acpar/forward.js';
import { registryStatus } from '../acpar/gate.js';
import { MANDATE_HEADER } from '../acpar/mandates.js';
import { createRegistry } from '../acpar/service.js';
import { followWarnings } from '../acpar/warnings.js';
import { hasWebBotAuth, webBotResolver } from '../acpar/webbotauth.js';
import { ADMIN_PATH, ALERTS, clean, plainPath, YELLOWS } from '../guard/detect.js';
import { HOURS, rank, readColor, setColor } from './color.js';
import { openCommands } from './commands.js';
import { openEvidence } from './evidence.js';
import { holdIsActive, openImmune, ownerDecides, readHolds } from './immune.js';
import { openAlerts, openOwner, readPhones } from './owner.js';
import { openPush } from './push.js';
import { fileStore } from './store.js';

const PORT = Number(process.env.PORT || 8788);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const PUBLIC_URL = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).origin : '';
const PROTECT_URL = process.env.PROTECT_URL ? new URL(process.env.PROTECT_URL).origin : '';
const UPSTREAM = (process.env.UPSTREAM_REGISTRY_URL || '').replace(/\/+$/, '');
const MAX_BODY = Number(process.env.MAX_BODY_MB || 10) * 1024 * 1024;
const list = (name) => (process.env[name] || '').split(',').map((s) => s.trim()).filter(Boolean);
const allowDids = list('ALLOW_DIDS');
const LEVEL = process.env.SECURITY_LEVEL || '';
if (!['', '1'].includes(LEVEL)) throw new Error('Only SECURITY_LEVEL=1 is built. See SECURITY_LEVELS.md.');
const level1 = LEVEL === '1';
// Agents can use models. They cannot download, delete or replace them.
const MODEL_PATHS = [
  '/', '/api/chat', '/api/generate', '/api/embed', '/api/embeddings', '/api/tags', '/api/show', '/api/ps', '/api/version',
  '/v1/chat/completions', '/v1/completions', '/v1/responses', '/v1/embeddings', '/v1/models', '/v1/messages',
];
const openPaths = list('ALLOW_PATHS').length ? list('ALLOW_PATHS') : MODEL_PATHS;
const everyPath = openPaths.includes('all');
const approvePaths = list('APPROVE_PATHS');
if (approvePaths.some((p) => !/^\/[^?#%\\\s]*$/.test(p))) throw new Error('APPROVE_PATHS must list plain paths, such as /api/delete.');
// With every path open, a differently spelled path could avoid the question.
if (approvePaths.length && everyPath) throw new Error('APPROVE_PATHS cannot be combined with ALLOW_PATHS=all. List the open paths.');
const notifyUrl = process.env.NOTIFY_URL ? new URL(process.env.NOTIFY_URL).href : '';
const publicRegistry = process.env.PUBLIC_REGISTRY === '1';
const maxPerMinute = Number(process.env.MAX_PER_MINUTE || (level1 ? 120 : 0));
const keepEvidence = process.env.EVIDENCE === '1' || level1;
const guards = list('GUARDS');
const reporters = list('REPORTERS');
const badgeIssuers = list('BADGE_ISSUERS');
const badReporter = [...guards, ...reporters, ...badgeIssuers].find((did) => !isDid(did));
if (badReporter) throw new Error(`GUARDS, REPORTERS or BADGE_ISSUERS has an invalid identifier: ${badReporter}`);
const badDid = allowDids.find((did) => !isDid(did));
if (badDid) throw new Error(`ALLOW_DIDS has an invalid identifier: ${badDid}`);
const agentNames = new Map(list('AGENT_NAMES').map((item) => [item.slice(item.indexOf('=') + 1), clean(item.slice(0, item.indexOf('=')), 40)]));
const issuers = list('MANDATE_ISSUERS');
const badIssuer = issuers.find((did) => !isDid(did));
if (badIssuer) throw new Error(`MANDATE_ISSUERS has an invalid identifier: ${badIssuer}`);
if (issuers.length && (allowDids.length || list('ALLOW_WEB_BOTS').length)) {
  throw new Error('With MANDATE_ISSUERS, agents get in only with a mandate. Remove ALLOW_DIDS and ALLOW_WEB_BOTS.');
}
const stampHours = Number(process.env.BITCOIN_STAMP_HOURS || 0);
if (!(stampHours >= 0)) throw new Error('BITCOIN_STAMP_HOURS must be a number of hours.');
if (stampHours && !keepEvidence) throw new Error('BITCOIN_STAMP_HOURS needs EVIDENCE=1.');
const feeds = list('WARNING_FEEDS').map((item) => {
  const at = item.indexOf('=');
  return { did: item.slice(0, at), url: new URL(item.slice(at + 1)).href };
});
if (approvePaths.length && !process.env.OWNER_URL && PUBLIC_URL.startsWith('http:') && new URL(PUBLIC_URL).hostname !== 'localhost') {
  throw new Error('APPROVE_PATHS needs a PUBLIC_URL or OWNER_URL with https. Phones allow passkeys only there.');
}
const OWNER_URL = process.env.OWNER_URL ? new URL(process.env.OWNER_URL).origin : '';
if (OWNER_URL && !OWNER_URL.startsWith('https:') && new URL(OWNER_URL).hostname !== 'localhost') {
  throw new Error('OWNER_URL must start with https. Phones allow passkeys and alerts only there.');
}
const audiences = PUBLIC_URL ? [PUBLIC_URL] : [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];

if (level1) {
  const refuse = (why) => {
    throw new Error(`SECURITY_LEVEL=1 will not start: ${why}`);
  };
  if (UPSTREAM) refuse('UPSTREAM_REGISTRY_URL lets in agents you did not choose.');
  if (list('ALLOW_WEB_BOTS').length) refuse('ALLOW_WEB_BOTS lets in everyone who uses that company, not one agent you chose.');
  if (publicRegistry) refuse('PUBLIC_REGISTRY shows strangers which agents you use.');
  const extra = openPaths.find((p) => !MODEL_PATHS.includes(p));
  if (extra) refuse(`ALLOW_PATHS opens "${extra}", which is not one of the usual paths for using models.`);
  if (!(maxPerMinute >= 1 && maxPerMinute <= 1000)) refuse('MAX_PER_MINUTE must be 1 to 1000.');
  if (process.env.EVIDENCE === '0') refuse('it needs the evidence record. Remove EVIDENCE=0.');
  if (PUBLIC_URL.startsWith('http:') && !['localhost', '127.0.0.1', '[::1]'].includes(new URL(PUBLIC_URL).hostname)) {
    refuse('PUBLIC_URL must start with https, or others could read your traffic.');
  }
  const agree = process.env.WARNING_THRESHOLD ? Number(process.env.WARNING_THRESHOLD) : Math.floor(feeds.length / 2) + 1;
  if (feeds.length && !(agree >= 2)) refuse('one outside operator could shut out your own agents. Follow at least 2, and require 2 to agree.');
}

fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });

function secretFile(name, create) {
  const file = path.join(DATA_DIR, name);
  if (!fs.existsSync(file)) fs.writeFileSync(file, create(), { mode: 0o600, flag: 'wx' });
  return fs.readFileSync(file, 'utf8').trim();
}

const newKey = JSON.stringify(await generateKeyFile(), null, 2);
const logKey = await loadKeyFile(JSON.parse(secretFile('log-key.json', () => newKey)));
// Without this token anyone could register themselves and walk through the gate.
const token = Buffer.from(secretFile('registration-token', () => crypto.randomBytes(32).toString('hex')));

/** Read each time, so cancelling a mandate works at once. */
function isCancelled(id) {
  const file = path.join(DATA_DIR, 'cancelled-mandates.txt');
  return fs.existsSync(file) && fs.readFileSync(file, 'utf8').split(/\s+/).includes(id);
}

const evidence =
  keepEvidence
    ? await openEvidence({
        dir: path.join(DATA_DIR, 'evidence'),
        logKey,
        stampHours,
        calendars: list('OTS_CALENDARS').length ? list('OTS_CALENDARS') : undefined,
      })
    : null;

const ownerPage = approvePaths.length > 0 || Boolean(OWNER_URL);
const push = ownerPage ? openPush({ dir: DATA_DIR, phones: () => readPhones(DATA_DIR).map((p) => p.id) }) : null;
const recent = ownerPage ? openAlerts(DATA_DIR) : null;

/**
 * Tells the owner to look, on every phone with alerts on and at NOTIFY_URL. The words are fixed:
 * a phone shows them while locked, and whoever runs NOTIFY_URL can read them. `outside` is what
 * that address gets if it should learn less. An alert that repeats waits until `gap` has passed.
 */
const NOTICE_GAP = 30_000;
const notices = new Map(); // key -> when it may be sent again
function notify(text, { title = 'Your AI server', outside = text, ttl = 86_400, gap = NOTICE_GAP, key = text } = {}) {
  const free = notices.get(key) || 0;
  if (free === Infinity) return; // One is already on its way, and it covers this too.
  const wait = free - Date.now();
  if (wait > 0) {
    notices.set(key, Infinity);
    setTimeout(() => {
      notices.delete(key);
      notify(text, { title, outside, ttl, gap, key });
    }, wait).unref();
    return;
  }
  notices.set(key, Date.now() + gap);
  push?.send({ title, body: text }, { ttl });
  if (!notifyUrl) return;
  fetch(notifyUrl, { method: 'POST', body: outside, redirect: 'manual', signal: AbortSignal.timeout(5000) })
    .then((r) => r.ok || Promise.reject(new Error(`HTTP ${r.status}`)))
    .catch((err) => console.error(JSON.stringify({ event: 'notify_failed', error: String(err) })));
}

/** Adds to the list on the owner's page. A full disk must not stop the hold or the pop-up. */
function tell(alert) {
  try {
    recent?.add(alert);
  } catch (err) {
    console.error(JSON.stringify({ event: 'alert_not_listed', error: String(err) }));
  }
}

const holdsFile = path.join(DATA_DIR, 'blocks.jsonl');
const immune = openImmune({
  file: holdsFile,
  reporters,
  guards,
  reportsNeeded: process.env.REPORTS_NEEDED ? Number(process.env.REPORTS_NEEDED) : undefined,
  exempt: issuers,
  maxPerMinute,
  strikes: level1,
  onHold(entry) {
    console.log(JSON.stringify({ event: 'agent_on_hold', ...entry }));
    tell({ title: 'Your gate put an agent on hold', about: entry.about, advice: entry.until === null ? 'It stays out until you let it back in.' : 'It stays out for up to 24 hours. You can let it back in sooner.' });
    notify('Your ACPAR gate put an agent on hold.');
    evidence?.add({ type: 'hold', ...entry }).catch((err) => console.error(JSON.stringify({ event: 'error', error: String(err) })));
  },
  onAlert: (alert) => console.log(JSON.stringify({ event: 'agent_reported', ...alert })),
});

// On yellow and red, agents get half the usual number of requests.
const alertPerMinute = maxPerMinute ? Math.max(1, Math.floor(maxPerMinute / 2)) : 60;
const color = () => readColor(DATA_DIR);
const onAlert = () => color().color !== 'green';
const COLOR_ADVICE = {
  green: 'Your normal settings apply again.',
  yellow: 'Your own agents keep working, more slowly. Changing models needs your OK, and nobody new gets in. It ends by itself after a few days.',
  red: 'Your own agents can only use the models you have. Everything else is closed. After a day it steps down to yellow.',
};
const COLOR_BY = { owner: 'Set by you or someone with your access', time: 'The time ran out', gate: 'The file with the color cannot be read. Set the color again' };

/**
 * Why the present color closes this path, or null. `ask` means that the owner can still say yes.
 * The path is read the way the AI server would read it, so another spelling does not help.
 */
const ODD_PATH = /%|\\|\/\/|\/\.\.?(\/|$)/;
function closedByColor(url) {
  const { color: now } = color();
  if (now === 'green') return null;
  const [plain] = url.split('?');
  if (now === 'red') return MODEL_PATHS.includes(plain) ? null : { reason: 'This server is on red alert. Only the usual paths for using models are open.' };
  const path = plainPath(url);
  if (path === null || ODD_PATH.test(plain)) return { reason: 'This server is on yellow alert. Write the path plainly.' };
  return ADMIN_PATH.test(path) ? { ask: Boolean(owner), reason: 'This server is on yellow alert. Agents cannot change models now.' } : null;
}

/** Notices every change of color, whoever made it, and tells the owner. */
let lastColor = color();
const inProgress = new Map(); // response -> { url, approved, unnamed }
function watchColor() {
  const next = color();
  if (next.color !== lastColor.color) {
    const { by, reason } = next;
    console.log(JSON.stringify({ event: 'alert_color', from: lastColor.color, ...next }));
    tell({
      title: `Your server is on ${next.color}${next.color === 'green' ? ' again' : ' alert'}`,
      about: Object.hasOwn(ALERTS, reason) ? `Your guard found: ${ALERTS[reason][1]}` : COLOR_BY[by] || '',
      advice: COLOR_ADVICE[next.color],
    });
    notify('Open your server page to read why.', { title: `Your AI server changed to ${next.color}`, outside: 'Your ACPAR gate changed its alert color. Open its owner page.', key: `color-${next.color}` });
    evidence?.add({ type: 'color', from: lastColor.color, color: next.color, by, reason, until: next.until }).catch((err) => console.error(JSON.stringify({ event: 'error', error: String(err) })));
    lastColor = next;
  }
  if (next.color === 'green') return;
  for (const [res, { url, approved, unnamed }] of inProgress) {
    const closed = closedByColor(url);
    if (unnamed || (closed && !(closed.ask && approved))) res.destroy();
  }
}
setInterval(watchColor, 1000).unref();
function changeColor(...args) {
  setColor(DATA_DIR, ...args);
  watchColor();
}

const owner = ownerPage
  ? openOwner({
      dir: DATA_DIR,
      origins: OWNER_URL ? [...audiences, OWNER_URL] : audiences,
      push,
      alerts: recent,
      names: agentNames,
      commands: openCommands({ dir: DATA_DIR, holdsFile, cut: immune.cut, ai: PROTECT_URL, agents: allowDids, names: agentNames }),
      onCommand: async (entry) => evidence?.add({ type: 'command', ...entry }),
      held: immune.held,
      color,
      onRaise: changeColor,
      onHold(id) {
        ownerDecides(holdsFile, 'hold', id);
        immune.cut(id);
      },
      notify: () => notify('An agent is waiting for your OK. Open the owner page of your ACPAR gate.', { title: 'Your OK is needed', ttl: 900 }),
    })
  : null;

const store = await fileStore(path.join(DATA_DIR, 'ledger.jsonl'));
const registry = createRegistry({
  store,
  heldLocally: immune.held,
  badgeIssuers,
  logKey,
  audiences,
  lookupPeer: async (did) => {
    if (allowDids.includes(did)) return 'active';
    if (!UPSTREAM) return null;
    // With mandates, the mandate lets an agent in, and the other registry can only take that away.
    if (onAlert() && !issuers.length) return 'not one that the owner named, and this server is on alert';
    return (await registryStatus(UPSTREAM, did)) || 'of unknown status';
  },
  mandates: issuers.length ? { issuers, isCancelled } : null,
  warningsAbout: feeds.length
    ? followWarnings({
        feeds,
        threshold: process.env.WARNING_THRESHOLD ? Number(process.env.WARNING_THRESHOLD) : undefined,
        ignore: list('WARNING_IGNORE'),
        onError: (did, err) => console.error(JSON.stringify({ event: 'warning_feed_failed', did, error: String(err) })),
      })
    : null,
  resolveWebBot: webBotResolver({
    agents: list('ALLOW_WEB_BOTS'),
    dids: allowDids,
    onError: (agent, err) => console.error(JSON.stringify({ event: 'web_bot_keys_failed', agent, error: String(err) })),
  }),
});

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data, null, 2));
}

function hasToken(req) {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer /, ''));
  return given.length === token.length && crypto.timingSafeEqual(given, token);
}

/** Only plain paths can match, so tricks such as /api/chat/../delete are refused. */
function pathAllowed(url) {
  if (everyPath) return true;
  const [plain] = url.split('?');
  if (ODD_PATH.test(plain)) return false;
  return openPaths.includes(plain) || approvePaths.includes(plain);
}

// The owner sees the method, address and text of a request, but not its headers. So a header that
// could change what those mean is refused, and only these are passed on.
const SEEN_TYPES = /^(application\/([\w.+-]+\+)?json|application\/x-www-form-urlencoded|text\/plain)(\s*;\s*charset="?utf-8"?)?\s*$/i;
function unseenPart(headers) {
  if (headers['content-encoding']) return 'The owner cannot read a compressed request.';
  if (Object.keys(headers).some((h) => /method|override|original-ur|rewrite/.test(h) && !h.startsWith('access-control-'))) return 'A header tries to change what this request does.';
  if (headers['content-type'] && !SEEN_TYPES.test(headers['content-type'])) return 'The owner can approve only JSON, plain text or simple forms.';
  return null;
}
const onlySeen = (headers) => Object.fromEntries(['content-type', 'accept', 'user-agent'].filter((h) => headers[h]).map((h) => [h, headers[h]]));

async function proxy(req, res, body) {
  // An agent signs for one address. If several are configured, use the one it signed for.
  const host = `${PUBLIC_URL ? new URL(PUBLIC_URL).protocol : 'http:'}//${req.headers.host}`;
  const expected = { audience: audiences.includes(host) ? host : audiences[0], method: req.method, path: req.url };
  const bodySha256 = await sha256Hex(body);
  const request = { type: 'decision', aud: expected.audience, method: req.method, path: req.url, body: bodySha256 };
  const proof = req.headers[PROOF_HEADER.toLowerCase()];
  const mandate = req.headers[MANDATE_HEADER.toLowerCase()];
  const badge = req.headers[BADGE_HEADER.toLowerCase()];
  // `signer` is given only when the agent's signature on this very request was checked.
  const refuse = async (status, answer, code, signer = null) => {
    const who = signer ? { signer, ...(proof ? { proof } : {}) } : {};
    await evidence?.addRefusal({ ...request, path: req.url.slice(0, 500), decision: 'BLOCK', code, reason: answer.reason, ...who });
    return send(res, status, answer);
  };
  const block = (reason) => ({ ok: false, decision: 'BLOCK', reason });
  const headers = { get: (name) => req.headers[name.toLowerCase()] ?? null };
  const result =
    !proof && hasWebBotAuth(headers)
      ? await registry.authorizeWebBot(headers, { ...expected, body })
      : await registry.authorize(proof, { ...expected, bodySha256 }, mandate, badge);
  const plainPath = req.url.split('?')[0].slice(0, 100);
  if (result.status !== 200) {
    result.suspect?.forEach((id) => immune.strike(id, 'outside-mandate', plainPath));
    return refuse(result.status, result.body, result.suspect ? 'outside-mandate' : 'not-permitted', result.suspect?.at(-1));
  }
  const { did, webBot } = result.body;
  const signer = did || webBot;
  const chain = issuers.length ? decodeProof(mandate).map((m) => m.payload) : [];
  const answerable = chain.length ? [...new Set(chain.map((p) => p.to))] : [signer];
  if (answerable.filter((id) => !immune.withinLimit(id)).length) {
    return refuse(429, block('Too many requests this minute.'), 'too-many', signer);
  }
  if (onAlert() && answerable.some((id) => immune.countThisMinute(id) > alertPerMinute)) {
    return refuse(429, block('This server is on alert and takes fewer requests a minute.'), 'alert-too-many', signer);
  }
  if (!pathAllowed(req.url)) {
    answerable.forEach((id) => immune.strike(id, 'path-not-open', plainPath));
    return refuse(403, block('This path is not open to agents.'), 'path-not-open', signer);
  }
  // A hold may have been placed while the signature was being checked.
  const everyone = [...chain.map((p) => p.did), ...answerable];
  const why = everyone.map(immune.held).find(Boolean);
  if (why) return refuse(403, block(why), 'on-hold', signer);
  immune.track(res, everyone);
  // Not a strike: an honest agent cannot know that the color changed.
  let closed = closedByColor(req.url);
  if (closed && !closed.ask) return refuse(403, block(closed.reason), 'alert-closed', signer);
  let approval = null;
  let passOn = req;
  if (closed || approvePaths.includes(req.url.split('?')[0])) {
    const hidden = unseenPart(req.headers);
    if (hidden) return refuse(403, { ...block(hidden), code: 'cannot-be-shown' }, 'cannot-be-shown', signer);
    passOn = { method: req.method, url: req.url, headers: onlySeen(req.headers) };
    const answer = await owner.ask({
      ids: answerable, signer, name: result.body.agent?.selfDeclared.name, aud: expected.audience, method: req.method, path: req.url, bytes: body, body: bodySha256, res,
    });
    if (!answer.approval) return refuse(answer.status, { ...block(answer.message), code: answer.code }, answer.code, signer);
    approval = answer.approval;
    // Waiting takes time. The mandate, a revocation, a warning or a hold may have changed.
    const again = await registry.stillPermitted(signer, did && proof ? decodeProof(proof).payload : undefined, mandate, badge);
    if (again.status !== 200) return refuse(again.status, again.body, 'not-permitted', signer);
    const since = everyone.map(immune.held).find(Boolean);
    if (since) return refuse(403, block(since), 'on-hold', signer);
  }
  // The color may have changed while the lines above waited.
  closed = closedByColor(req.url);
  if (closed && !(closed.ask && approval)) return refuse(403, block(closed.reason), 'alert-closed', signer);
  if (!res.destroyed) {
    inProgress.set(res, { url: req.url, approved: Boolean(approval), unnamed: result.body.source === 'peer-registry' && !allowDids.includes(did) });
    res.on('close', () => inProgress.delete(res));
  }
  // Written before the request goes on. If it cannot be written, the request is refused.
  const number = await evidence?.add({
    ...request,
    decision: 'ALLOW',
    signer,
    ...(did && proof ? { proof } : { signature: headers.get('signature'), signatureInput: headers.get('signature-input') }),
    ...(issuers.length ? { mandate } : {}),
    ...(badgeIssuers.length ? { badge } : {}),
    ...(approval ? { approval } : {}),
  });
  if (res.destroyed) return evidence?.add({ type: 'result', for: number, status: 0, body: null, complete: false });
  const outcome = await forward({ origin: PROTECT_URL, req: passOn, body, res, extra: did ? { 'X-ACPAR-DID': did } : { 'X-ACPAR-Web-Bot': webBot } });
  await evidence?.add({ type: 'result', for: number, ...outcome });
}

async function report(res, json) {
  try {
    const outcome = await immune.report(json, {
      audiences,
      claimNonce: store.claimNonce,
      onReport: async (entry) => evidence?.add({ type: 'report', ...entry }),
    });
    return send(res, 200, { ok: true, outcome });
  } catch (err) {
    if (err instanceof AcparError) return send(res, 403, { ok: false, code: err.code || 'invalid-report', error: err.message });
    throw err;
  }
}

const ALERT_GAP = 600_000;
const ALERTS_PER_MINUTE = 60; // Counted apart from requests and reports, so alerts cannot use up a guard's right to ask for a hold.
let alertMinute = { minute: 0, count: 0 };

/** Checks one signed message from a guard. Returns it, or { refused }. */
async function fromGuard(json, type, fields) {
  const no = (status, code) => ({ refused: { status, code } });
  let p;
  try {
    p = await checkStatement(json, { type, audiences });
  } catch (err) {
    if (err instanceof AcparError) return no(403, `invalid-${type}`);
    throw err;
  }
  if (!guards.includes(p.did)) return no(403, 'not-a-guard');
  // During a full stop a guard may still warn you, but not after it was shut out itself.
  if (holdIsActive(readHolds(holdsFile).filter((e) => e.about === p.did).at(-1))) return no(403, 'guard-on-hold');
  if (Object.keys(p).sort().join() !== ['aud', 'code', 'did', 'iat', 'nonce', 'type', ...fields].sort().join() || !Object.hasOwn(ALERTS, p.code)) return no(403, `invalid-${type}`);
  const minute = Math.floor(Date.now() / 60_000);
  if (alertMinute.minute !== minute) alertMinute = { minute, count: 0 };
  if (++alertMinute.count > ALERTS_PER_MINUTE) return no(429, 'too-many');
  if (!(await store.claimNonce(`${p.did}|${p.nonce}`, p.iat + 121, p.iat))) return no(403, 'already-used');
  return p;
}

/** A guard asks for yellow. It can never ask for red, for green, or for a color to end sooner. */
const YELLOWS_PER_DAY = 3;
let yellowTimes = [];
async function guardYellow(res, json) {
  const p = await fromGuard(json, 'yellow', []);
  if (p.refused) return send(res, p.refused.status, { ok: false, code: p.refused.code });
  if (!YELLOWS.includes(p.code)) return send(res, 403, { ok: false, code: 'invalid-yellow' });
  const { color: now, until } = color();
  if (rank(now) > rank('yellow')) return send(res, 200, { ok: true, outcome: 'already' });
  if (now === 'green') {
    yellowTimes = yellowTimes.filter((t) => t > Date.now() - 86_400_000);
    // So a guard that was fooled cannot keep undoing the owner's decision.
    if (yellowTimes.length >= YELLOWS_PER_DAY) return send(res, 200, { ok: true, outcome: 'limit-reached' });
    yellowTimes.push(Date.now());
  } else if (until > Date.now() / 1000 + HOURS.yellow * 3600) return send(res, 200, { ok: true, outcome: 'already' });
  changeColor('yellow', { by: p.did, reason: p.code });
  return send(res, 200, { ok: true, outcome: 'yellow' });
}

/**
 * A guard's alert for the owner's phone. It can only inform: nothing is held, opened or changed.
 * The guard sends a fixed code, and the words come from our own list. `subject`, such as a model's
 * name, may have been chosen by a stranger, so it appears on the page only, never in a pop-up.
 */
async function guardAlert(res, json) {
  const p = await fromGuard(json, 'alert', ['subject']);
  if (p.refused) return send(res, p.refused.status, { ok: false, code: p.refused.code });
  if (typeof p.subject !== 'string') return send(res, 403, { ok: false, code: 'invalid-alert' });
  const [severity, title, advice] = ALERTS[p.code];
  tell({ title, about: clean(p.subject), advice });
  if (!notifyUrl && !push?.any()) return send(res, 200, { ok: true, outcome: 'no-phone' });
  if (severity !== 'low') {
    // Calm words on purpose: Chrome on Android hides notifications that read like a scam. The page says what was found.
    notify('Open your server page to read it.', { title: severity === 'high' ? 'Important alert from your AI server' : 'New alert from your AI server', key: title, outside: 'ACPAR Guard found something. Open the owner page of your ACPAR gate.', gap: ALERT_GAP });
  }
  return send(res, 200, { ok: true, outcome: 'passed-on' });
}

async function handle(req, res) {
  if (!req.url.startsWith('/') || req.url.startsWith('//')) return send(res, 400, { ok: false, error: 'Bad request path.' });
  const url = new URL(req.url, audiences[0]);
  const body = await readBody(req, MAX_BODY);
  if (!body) return send(res, 413, { ok: false, error: 'Request body is too large.' });

  if (url.pathname === '/api/acpar/health') {
    return send(res, 200, { ok: true, service: 'acpar-sentry-node', upstreamRegistry: UPSTREAM || null, protecting: Boolean(PROTECT_URL) });
  }
  if (url.pathname.startsWith('/api/acpar/')) {
    // The list of your agents is private. Revoking and reporting need no token, because they are signed.
    if (!publicRegistry && !['register', 'revoke', 'report', 'alert', 'yellow'].includes(url.pathname.slice('/api/acpar/'.length)) && !hasToken(req)) {
      return send(res, 401, { ok: false, error: 'This needs the token stored in DATA_DIR/registration-token.' });
    }
    if (url.pathname === '/api/acpar/register' && onAlert()) {
      return send(res, 403, { ok: false, error: 'This server is on alert, so nobody new gets in. The owner can go back to green first.' });
    }
    if (url.pathname === '/api/acpar/register' && !hasToken(req)) {
      return send(res, 401, { ok: false, error: 'Registration needs the token stored in DATA_DIR/registration-token.' });
    }
    let json = null;
    if (req.method === 'POST') {
      try {
        json = JSON.parse(body.toString('utf8'));
      } catch {
        json = null;
      }
      if (!json || typeof json !== 'object') return send(res, 400, { ok: false, error: 'Send a JSON body.' });
    }
    if (req.method === 'POST' && url.pathname === '/api/acpar/report') return report(res, json);
    if (req.method === 'POST' && url.pathname === '/api/acpar/alert') return guardAlert(res, json);
    if (req.method === 'POST' && url.pathname === '/api/acpar/yellow') return guardYellow(res, json);
    const result = await registry.handle(req.method, url, json);
    if (url.pathname === '/api/acpar/revoke' && result.status === 200) immune.cut(result.body.did);
    return send(res, result.status, result.body);
  }
  if (owner && (await owner.handle(req, res, url.pathname, body))) return;
  if (PROTECT_URL) return proxy(req, res, body);
  return send(res, 404, { ok: false, error: 'Not found.' });
}

http
  .createServer((req, res) => {
    handle(req, res).catch((err) => {
      console.error(JSON.stringify({ event: 'error', error: String(err) }));
      if (res.headersSent) res.destroy();
      else send(res, 500, { ok: false, decision: 'BLOCK', error: 'Internal error.' });
    });
  })
  .listen(PORT, HOST, () => {
    console.log(
      JSON.stringify({
        event: 'started',
        listen: `http://${HOST}:${PORT}`,
        audiences,
        protecting: PROTECT_URL || null,
        upstreamRegistry: UPSTREAM || null,
        warningFeeds: feeds.length,
        mandatesRequired: issuers.length > 0,
        evidence: Boolean(evidence),
        securityLevel: LEVEL || null,
        alertColor: lastColor.color,
        approvePaths: approvePaths.length,
        ownerPage: ownerPage ? (OWNER_URL || audiences[0]) + '/acpar/owner' : null,
        badgeRequired: badgeIssuers.length > 0,
        guards: guards.length,
        reporters: reporters.length,
        bitcoinStampHours: stampHours || null,
        logKey: logKey.publicKey,
        registrationTokenFile: path.join(DATA_DIR, 'registration-token'),
      })
    );
  });
