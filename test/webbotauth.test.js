import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startConnector } from '../acpar/connect.js';
import { generateKeyFile, loadKeyFile, memoryNonceStore } from '../acpar/core.js';
import { createGate } from '../acpar/gate.js';
import { checkWebBotAuth, keyDirectory, keyThumbprint, readKeys, signWebBotAuth, webBotOrigin, webBotResolver } from '../acpar/webbotauth.js';

const AUD = 'https://ai.example';
const AGENT = 'https://signature-agent.test';
// The published RFC 9421 test key, also used by the Web Bot Auth draft.
const TEST_JWK = {
  kty: 'OKP',
  crv: 'Ed25519',
  d: 'n4Ni-HpISpVObnQMW0wOhCKROaIKqKtW_2ZYb2p9KcU',
  x: 'JrQLj5P_89iXES9-vFgrIy29clF9CC_oPPsw3c5D0bs',
};
const bytes = (s) => new TextEncoder().encode(s);
const newKey = async () => loadKeyFile(await generateKeyFile());
const rules = (options = {}) => ({
  resolve: webBotResolver({ agents: [AGENT], fetchDirectory: async () => readKeys({ keys: [TEST_JWK] }), ...options }),
  permit: () => true,
  claimNonce: memoryNonceStore({ startedAt: 0 }),
});

async function send(key, change = {}) {
  const { url = `${AUD}/api/chat?x=1`, method = 'POST', body = '{"a":1}' } = change;
  const headers = new Headers(await signWebBotAuth(key, { url, method, body, signatureAgent: 'https://me.example' }));
  return [headers, { audience: AUD, method, path: url.slice(AUD.length), body: bytes(body) }];
}

test('the thumbprint matches the one printed in the Web Bot Auth draft', async () => {
  assert.deepEqual([...(await readKeys({ keys: [TEST_JWK] })).keys()], ['poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U']);
});

const cloudflare = await import('web-bot-auth').catch(() => null);
test('works both ways with the web-bot-auth library by Cloudflare', { skip: !cloudflare && 'run npm ci first' }, async () => {
  const { signerFromJWK, verifierFromJWK } = await import('web-bot-auth/crypto');
  const signer = await signerFromJWK(TEST_JWK);
  const now = new Date();
  for (const agent of [`sig1="${AGENT}"`, `"${AGENT}"`]) {
    const headers = new Headers({ 'Signature-Agent': agent });
    const signed = await cloudflare.sign(new Request(`${AUD}/page`, { headers }), {
      signer,
      created: now,
      expires: new Date(+now + 300_000),
      nonce: cloudflare.generateNonce(),
    });
    headers.set('Signature', signed.signature);
    headers.set('Signature-Input', signed.signatureInput);
    const expected = { audience: AUD, method: 'GET', path: '/page', body: bytes('') };
    const r = rules();
    assert.equal((await checkWebBotAuth(headers, expected, r)).id, AGENT);
    await assert.rejects(checkWebBotAuth(headers, expected, r), /already used/);
    await assert.rejects(checkWebBotAuth(headers, { ...expected, audience: 'https://other.example' }, rules()), /not valid/);
    // It covers only the server name, so it must not work for anything but reading.
    await assert.rejects(checkWebBotAuth(headers, { ...expected, method: 'POST' }, rules()), /method and full address/);
    await assert.rejects(checkWebBotAuth(headers, { ...expected, body: bytes('x') }, rules()), /method and full address/);
    await assert.rejects(checkWebBotAuth(headers, { ...expected, now: now / 1000 + 400 }, rules()), /expired/);
    await assert.rejects(checkWebBotAuth(headers, expected, rules({ agents: [] })), /not known/);
  }

  const key = await newKey();
  const verifier = await verifierFromJWK((await keyDirectory(key.did)).keys[0]);
  for (const [method, body] of [['GET', ''], ['POST', '{"a":1}']]) {
    const url = `${AUD}/x?y=1`;
    const headers = await signWebBotAuth(key, { url, method, body, signatureAgent: 'https://me.example' });
    const resolver = ({ keyid }) => (keyid === verifier.keyid ? verifier : undefined);
    const options = { resolver, validate: () => {} };
    assert.ok(await cloudflare.verify(new Request(url, { method, headers, body: body || undefined }), options));
    headers.Signature = headers.Signature.replace(/:./, (m) => (m === ':A' ? ':B' : ':A'));
    await assert.rejects(cloudflare.verify(new Request(url, { method, headers, body: body || undefined }), options));
  }
});

test('altered, incomplete and impersonated requests are refused', async () => {
  const key = await newKey();
  const other = await newKey();
  const r = () => rules({ dids: [key.did] });
  const [headers, expected] = await send(key);
  assert.equal((await checkWebBotAuth(headers, expected, r())).id, key.did);

  for (const change of [{ method: 'PUT' }, { path: '/api/delete' }, { path: '/api/chat?x=2' }, { audience: 'https://b.example' }]) {
    await assert.rejects(checkWebBotAuth(headers, { ...expected, ...change }, r()), /not valid/);
  }
  await assert.rejects(checkWebBotAuth(headers, { ...expected, body: bytes('{"a":2}') }, r()), /body was changed/);
  await assert.rejects(checkWebBotAuth(headers, { ...expected, now: Date.now() / 1000 - 60 }, r()), /future/);

  const without = async (part, reason) => {
    const h = new Headers(headers);
    h.set('signature-input', h.get('signature-input').replace(part, ''));
    await assert.rejects(checkWebBotAuth(h, expected, r()), reason, part);
  };
  await without(' "content-digest"', /Content-Digest/);
  await without(' "@query"', /full address/);
  await without('"@method" ', /method/);
  await without(/;nonce="[^"]*"/, /nonce/);
  await without(' "signature-agent";key="sig1"', /cover Signature-Agent/);
  await without(/;expires=\d+/, /expires/);
  await without(';tag="web-bot-auth"', /no "web-bot-auth"/);

  // Naming someone else in X-ACPAR-DID does not help, because the key does not match it.
  const [forged] = await send(other);
  forged.set('X-ACPAR-DID', key.did);
  await assert.rejects(checkWebBotAuth(forged, expected, r()), /not known/);
  // Nor does claiming someone else's key.
  forged.set('signature-input', forged.get('signature-input').replace(/keyid="[^"]*"/, `keyid="${await keyThumbprint(key.publicKey)}"`));
  await assert.rejects(checkWebBotAuth(forged, expected, r()), /not valid/);
  // Nor does pointing at an accepted address that does not list the key.
  const [pointing] = await send(other);
  pointing.delete('x-acpar-did');
  pointing.set('signature-agent', `sig1="${AGENT}"`);
  await assert.rejects(checkWebBotAuth(pointing, expected, rules()), /not known/);
  await assert.rejects(checkWebBotAuth(headers, expected, { ...r(), permit: () => false }), /not permitted/);
});

test('damaged signature headers are refused without crashing', async () => {
  const key = await newKey();
  const [headers, expected] = await send(key);
  const input = headers.get('signature-input');
  for (const bad of ['', 'sig1', 'sig1=', 'sig1=(', 'sig1=("a"', `${input}, ${input}`, `${input},`, input.replace('(', '("@method" '), 'x'.repeat(9000), 'sig1=();tag="web-bot-auth"', input.replace('"@path"', '"@path";req')]) {
    const h = new Headers(headers);
    h.set('signature-input', bad);
    await assert.rejects(checkWebBotAuth(h, expected, rules({ dids: [key.did] })), (err) => err.constructor.name === 'AcparError', bad);
  }
  for (const [name, bad] of [['signature', 'sig1=:AAAA:'], ['signature', 'other=:AAAA:'], ['signature-agent', 'sig1=5'], ['signature-agent', ''], ['content-digest', 'sha-256=:AAAA:']]) {
    const h = new Headers(headers);
    h.set(name, bad);
    await assert.rejects(checkWebBotAuth(h, expected, rules({ dids: [key.did] })), (err) => err.constructor.name === 'AcparError', bad);
  }
});

test('only chosen addresses are contacted, and not on every request', async () => {
  let calls = 0;
  let broken = false;
  const resolve = webBotResolver({
    agents: [AGENT],
    fetchDirectory: async () => {
      calls++;
      if (broken) throw new Error('down');
      return readKeys({ keys: [TEST_JWK] });
    },
  });
  const [keyid] = (await readKeys({ keys: [TEST_JWK] })).keys();
  assert.equal(await resolve({ keyid, url: 'https://evil.example' }), null);
  assert.equal(await resolve({ keyid, url: 'http://169.254.169.254' }), null);
  assert.equal(calls, 0);
  const found = await Promise.all([1, 2, 3].map(() => resolve({ keyid, url: AGENT })));
  assert.ok(found.every((f) => f.id === AGENT));
  broken = true;
  for (let i = 0; i < 5; i++) assert.equal(await resolve({ keyid: 'unknown', url: AGENT }), null);
  assert.ok(await resolve({ keyid, url: AGENT }));
  assert.equal(calls, 1);
  for (const bad of ['http://a.example', 'https://a.example/x', 'a.example', 'https://u@a.example']) assert.throws(() => webBotOrigin(bad));
});

test('createGate accepts both kinds of signature', async () => {
  const key = await newKey();
  const gate = createGate({ audience: AUD, allow: [key.did], claimNonce: memoryNonceStore({ startedAt: 0 }) });
  const request = async (k) => {
    const [headers] = await send(k);
    return new Request(`${AUD}/api/chat?x=1`, { method: 'POST', body: '{"a":1}', headers });
  };
  assert.deepEqual(await gate(await request(key)), { ok: true, decision: 'ALLOW', did: key.did });
  assert.equal((await gate(await request(await newKey()))).ok, false);
});

test('the self-hosted gate and the connector speak Web Bot Auth', async (t) => {
  const seen = [];
  const model = http.createServer((req, res) => {
    seen.push(req.headers);
    res.end('answer');
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const key = await newKey();
  const gate = spawn(process.execPath, ['sentry-node/server.js'], {
    env: {
      ...process.env,
      PORT: 18811,
      DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-wba-')),
      PROTECT_URL: `http://127.0.0.1:${model.address().port}`,
      ALLOW_DIDS: key.did,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => gate.stdout.once('data', r));
  const options = { origin: 'http://127.0.0.1:18811', port: 0, signatureAgent: 'https://me.example' };
  const good = await startConnector({ key, ...options });
  const bad = await startConnector({ key: await newKey(), ...options });
  t.after(() => {
    gate.kill();
    for (const s of [model, good, bad]) {
      s.close();
      s.closeAllConnections();
    }
  });
  await new Promise((r) => setTimeout(r, 1100));
  const ask = (server) => fetch(`http://127.0.0.1:${server.address().port}/api/chat?a=b%20c`, { method: 'POST', body: '{"q":"hé"}' });
  const res = await ask(good);
  assert.equal(await res.text(), 'answer');
  assert.equal(seen[0]['x-acpar-did'], key.did);
  assert.equal((await ask(bad)).status, 403);
  assert.equal(seen.length, 1);
});
