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
 *   UPSTREAM_REGISTRY_URL   also accept agents that this registry lists as active
 *   WARNING_FEEDS           operators whose warnings you follow: did:acpar:...=https://..., separated by commas
 *   WARNING_THRESHOLD       how many of them must agree before an agent is blocked (default: more than half)
 *   WARNING_IGNORE          identifiers you trust despite any warning, separated by commas
 *   MAX_BODY_MB             largest request body (default 10)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { generateKeyFile, loadKeyFile, PROOF_HEADER, sha256Hex } from '../acpar/core.js';
import { registryStatus } from '../acpar/gate.js';
import { createRegistry } from '../acpar/service.js';
import { followWarnings } from '../acpar/warnings.js';
import { fileStore } from './store.js';

const PORT = Number(process.env.PORT || 8788);
const HOST = process.env.HOST || '127.0.0.1';
const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');
const PUBLIC_URL = process.env.PUBLIC_URL ? new URL(process.env.PUBLIC_URL).origin : '';
const PROTECT_URL = (process.env.PROTECT_URL || '').replace(/\/+$/, '');
const UPSTREAM = (process.env.UPSTREAM_REGISTRY_URL || '').replace(/\/+$/, '');
const MAX_BODY = Number(process.env.MAX_BODY_MB || 10) * 1024 * 1024;
const list = (name) => (process.env[name] || '').split(',').map((s) => s.trim()).filter(Boolean);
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

const registry = createRegistry({
  store: await fileStore(path.join(DATA_DIR, 'ledger.jsonl')),
  logKey,
  audiences,
  lookupPeer: UPSTREAM ? (did) => registryStatus(UPSTREAM, did) : null,
  warningsAbout: feeds.length
    ? followWarnings({
        feeds,
        threshold: process.env.WARNING_THRESHOLD ? Number(process.env.WARNING_THRESHOLD) : undefined,
        ignore: list('WARNING_IGNORE'),
        onError: (did, err) => console.error(JSON.stringify({ event: 'warning_feed_failed', did, error: String(err) })),
      })
    : null,
});

function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data, null, 2));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function hasToken(req) {
  const given = Buffer.from((req.headers.authorization || '').replace(/^Bearer /, ''));
  return given.length === token.length && crypto.timingSafeEqual(given, token);
}

const HOP_BY_HOP = ['connection', 'keep-alive', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'host', 'content-length', 'expect'];

async function proxy(req, res, body) {
  // An agent signs for one address. If several are configured, use the one it signed for.
  const host = `${PUBLIC_URL ? new URL(PUBLIC_URL).protocol : 'http:'}//${req.headers.host}`;
  const result = await registry.authorize(req.headers[PROOF_HEADER.toLowerCase()], {
    audience: audiences.includes(host) ? host : audiences[0],
    method: req.method,
    path: req.url,
    bodySha256: await sha256Hex(body),
  });
  if (result.status !== 200) return send(res, result.status, result.body);

  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (!HOP_BY_HOP.includes(name) && !name.startsWith('x-acpar-')) headers.set(name, String(value));
  }
  headers.set('X-ACPAR-DID', result.body.did);
  headers.set('Accept-Encoding', 'identity');
  const abort = new AbortController();
  res.on('close', () => abort.abort());
  let upstream;
  try {
    upstream = await fetch(PROTECT_URL + req.url, {
      method: req.method,
      headers,
      body: body.length ? body : undefined,
      redirect: 'manual',
      signal: abort.signal,
    });
  } catch {
    return send(res, 502, { ok: false, error: 'The protected server did not answer.' });
  }
  const out = {};
  for (const [name, value] of upstream.headers) {
    if (!HOP_BY_HOP.includes(name) && name !== 'content-encoding') out[name] = value;
  }
  res.writeHead(upstream.status, out);
  if (!upstream.body) return res.end();
  return pipeline(Readable.fromWeb(upstream.body), res).catch(() => {});
}

async function handle(req, res) {
  if (!req.url.startsWith('/') || req.url.startsWith('//')) return send(res, 400, { ok: false, error: 'Bad request path.' });
  const url = new URL(req.url, audiences[0]);
  const body = await readBody(req);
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
        logKey: logKey.publicKey,
        registrationTokenFile: path.join(DATA_DIR, 'registration-token'),
      })
    );
  });
