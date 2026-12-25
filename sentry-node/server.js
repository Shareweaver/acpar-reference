#!/usr/bin/env node
/**
 * Self-hosted ACPAR gate and registry. No npm packages.
 *
 * With no settings it makes no outbound connections at all. See README.md.
 *
 *   PORT, HOST              where to listen (default 127.0.0.1:8788)
 *   DATA_DIR                ledger, log key and registration token (default ./data)
 *   PUBLIC_URL              the address agents use, e.g. https://ai.example.com
 *   PROTECT_URL             forward permitted requests here, e.g. http://127.0.0.1:11434 for Ollama
 *   ALLOW_DIDS              agents you permit without registering them, separated by commas
 *   ALLOW_WEB_BOTS          also permit agents that sign with Web Bot Auth and publish their keys at these
 *                           addresses, e.g. https://chatgpt.com, separated by commas
 *   ALLOW_PATHS             the only paths agents may use, separated by commas (default: all)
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
 *   MAX_BODY_MB             largest request body (default 10)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { generateKeyFile, isDid, loadKeyFile, PROOF_HEADER, sha256Hex } from '../acpar/core.js';
import { forward, readBody } from '../acpar/forward.js';
import { registryStatus } from '../acpar/gate.js';
import { MANDATE_HEADER } from '../acpar/mandates.js';
import { createRegistry } from '../acpar/service.js';
import { followWarnings } from '../acpar/warnings.js';
import { hasWebBotAuth, webBotResolver } from '../acpar/webbotauth.js';
import { openEvidence } from './evidence.js';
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
const allowPaths = list('ALLOW_PATHS');
const badDid = allowDids.find((did) => !isDid(did));
if (badDid) throw new Error(`ALLOW_DIDS has an invalid identifier: ${badDid}`);
const issuers = list('MANDATE_ISSUERS');
const badIssuer = issuers.find((did) => !isDid(did));
if (badIssuer) throw new Error(`MANDATE_ISSUERS has an invalid identifier: ${badIssuer}`);
if (issuers.length && (allowDids.length || list('ALLOW_WEB_BOTS').length)) {
  throw new Error('With MANDATE_ISSUERS, agents get in only with a mandate. Remove ALLOW_DIDS and ALLOW_WEB_BOTS.');
}
const stampHours = Number(process.env.BITCOIN_STAMP_HOURS || 0);
if (!(stampHours >= 0)) throw new Error('BITCOIN_STAMP_HOURS must be a number of hours.');
if (stampHours && process.env.EVIDENCE !== '1') throw new Error('BITCOIN_STAMP_HOURS needs EVIDENCE=1.');
const feeds = list('WARNING_FEEDS').map((item) => {
  const at = item.indexOf('=');
  return { did: item.slice(0, at), url: new URL(item.slice(at + 1)).href };
});
const audiences = PUBLIC_URL ? [PUBLIC_URL] : [`http://127.0.0.1:${PORT}`, `http://localhost:${PORT}`];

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
  process.env.EVIDENCE === '1'
    ? await openEvidence({
        dir: path.join(DATA_DIR, 'evidence'),
        logKey,
        stampHours,
        calendars: list('OTS_CALENDARS').length ? list('OTS_CALENDARS') : undefined,
      })
    : null;

const registry = createRegistry({
  store: await fileStore(path.join(DATA_DIR, 'ledger.jsonl')),
  logKey,
  audiences,
  lookupPeer: async (did) => {
    if (allowDids.includes(did)) return 'active';
    return UPSTREAM ? (await registryStatus(UPSTREAM, did)) || 'of unknown status' : null;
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
  const [plain] = url.split('?');
  if (/%|\\|\/\/|\/\.\.?(\/|$)/.test(plain)) return false;
  return !allowPaths.length || allowPaths.includes(plain);
}

async function proxy(req, res, body) {
  // An agent signs for one address. If several are configured, use the one it signed for.
  const host = `${PUBLIC_URL ? new URL(PUBLIC_URL).protocol : 'http:'}//${req.headers.host}`;
  const expected = { audience: audiences.includes(host) ? host : audiences[0], method: req.method, path: req.url };
  const bodySha256 = await sha256Hex(body);
  const request = { type: 'decision', aud: expected.audience, method: req.method, path: req.url, body: bodySha256 };
  const refuse = async (status, answer) => {
    await evidence?.addRefusal({ ...request, path: req.url.slice(0, 500), decision: 'BLOCK', reason: answer.reason });
    return send(res, status, answer);
  };
  if (!pathAllowed(req.url)) {
    return refuse(403, { ok: false, decision: 'BLOCK', reason: 'This path is not open to agents.' });
  }
  const proof = req.headers[PROOF_HEADER.toLowerCase()];
  const mandate = req.headers[MANDATE_HEADER.toLowerCase()];
  const headers = { get: (name) => req.headers[name.toLowerCase()] ?? null };
  const result =
    !proof && hasWebBotAuth(headers)
      ? await registry.authorizeWebBot(headers, { ...expected, body })
      : await registry.authorize(proof, { ...expected, bodySha256 }, mandate);
  if (result.status !== 200) return refuse(result.status, result.body);
  const { did, webBot } = result.body;
  // Written before the request goes on. If it cannot be written, the request is refused.
  const number = await evidence?.add({
    ...request,
    decision: 'ALLOW',
    signer: did || webBot,
    ...(did && proof ? { proof } : { signature: headers.get('signature'), signatureInput: headers.get('signature-input') }),
    ...(issuers.length ? { mandate } : {}),
  });
  const outcome = await forward({ origin: PROTECT_URL, req, body, res, extra: did ? { 'X-ACPAR-DID': did } : { 'X-ACPAR-Web-Bot': webBot } });
  await evidence?.add({ type: 'result', for: number, ...outcome });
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
    const result = await registry.handle(req.method, url, json);
    return send(res, result.status, result.body);
  }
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
        bitcoinStampHours: stampHours || null,
        logKey: logKey.publicKey,
        registrationTokenFile: path.join(DATA_DIR, 'registration-token'),
      })
    );
  });
