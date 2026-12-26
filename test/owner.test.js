import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { generateKeyFile, loadKeyFile, sha256Hex, signRequest } from '../acpar/core.js';
import { encodeMandate, MANDATE_HEADER, mandateId, signMandate } from '../acpar/mandates.js';
import { approvalChallenge, checkAssertion, newPhoneCode, openOwner, showText } from '../sentry-node/owner.js';

const newKey = async () => loadKeyFile(await generateKeyFile());
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const cli = (...args) =>
  new Promise((resolve) => execFile(process.execPath, ['acpar/cli.js', ...args], (err, stdout, stderr) => resolve({ ok: !err, stdout, stderr })));
const sha = (d) => crypto.createHash('sha256').update(d).digest();

/** Stands in for a phone: makes passkeys and signs with them as WebAuthn describes. */
function phone(origin) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = crypto.randomBytes(16).toString('base64url');
  const client = (type, challenge, o = {}) => Buffer.from(JSON.stringify({ type, challenge, origin, crossOrigin: false, ...o }));
  return {
    id,
    register: (code, challenge) => ({
      code, id, alg: -7, name: 'Test phone',
      publicKey: publicKey.export({ format: 'der', type: 'spki' }).toString('base64url'),
      clientDataJSON: client('webauthn.create', challenge).toString('base64url'),
    }),
    sign(challenge, { flags = 0b101, host = new URL(origin).hostname, ...o } = {}) {
      const data = client('webauthn.get', challenge, o);
      const auth = Buffer.concat([sha(host), Buffer.from([flags]), Buffer.alloc(4)]);
      const signature = crypto.sign('sha256', Buffer.concat([auth, sha(data)]), privateKey);
      return { id, authenticatorData: auth.toString('base64url'), clientDataJSON: data.toString('base64url'), signature: signature.toString('base64url') };
    },
  };
}

const PORT = 18850;
const origin = `http://localhost:${PORT}`;
const seen = [];
let lastHeaders;
const model = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c)).on('end', () => ((lastHeaders = req.headers), seen.push(`${req.method} ${req.url} ${body}`), res.end('done')));
});
const notices = [];
const bell = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c)).on('end', () => (notices.push(body), res.end()));
});
for (const s of [model, bell]) await new Promise((r) => s.listen(0, '127.0.0.1', r));
const local = (s) => `http://127.0.0.1:${s.address().port}`;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-owner-'));
const [agent, other, third] = await Promise.all([newKey(), newKey(), newKey()]);
const gate = spawn(process.execPath, ['sentry-node/server.js'], {
  env: {
    ...process.env, PORT, DATA_DIR: dir, PROTECT_URL: local(model), PUBLIC_URL: origin, SECURITY_LEVEL: '1', NOTIFY_URL: local(bell),
    ALLOW_DIDS: [agent, other, third].map((k) => k.did).join(','), APPROVE_PATHS: '/api/delete',
  },
  stdio: ['ignore', 'pipe', 'inherit'],
});
await new Promise((r) => gate.stdout.once('data', r));
await pause(1100);
test.after(() => (gate.kill(), model.close(), bell.close()));

const owner = async (name, data = {}, session = '') =>
  (await fetch(`${origin}/acpar/owner/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${session}` }, body: JSON.stringify(data) })).json();
async function ask(key, body, target = '/api/delete') {
  const url = origin + target;
  const res = await fetch(url, { method: 'DELETE', body, headers: { 'X-ACPAR-Proof': await signRequest(key, { url, method: 'DELETE', body }) } });
  const text = await res.text();
  return res.status === 200 ? text : JSON.parse(text).code;
}
async function waitingFor(session, count = 1) {
  for (let i = 0; i < 40; i++) {
    const { waiting } = await owner('waiting', {}, session);
    if (waiting.length === count) return waiting;
    await pause(50);
  }
  return assert.fail('nothing is waiting');
}

test('a risky request waits for a passkey signature over that exact request', async () => {
  const mine = phone(origin);
  assert.equal(await ask(agent, 'x'), 'no-owner-device');

  // Only someone with the code from the server can add a device.
  const { challenge } = await owner('start');
  assert.match((await owner('add', mine.register('AAAA-AAAA-AAAA', challenge))).error, /wrong or too old/);
  const code = /Code: (\S+)/.exec((await cli('add-phone', '--data', dir)).stdout)[1];
  assert.equal((await owner('add', mine.register(code.toLowerCase(), challenge))).ok, true);
  const thief = phone(origin);
  assert.match((await owner('add', thief.register(code, (await owner('start')).challenge))).error, /wrong or too old/, 'a code works once');

  // Signing in.
  assert.match((await owner('waiting')).error, /sign in/);
  const start = async () => (await owner('start')).challenge;
  assert.match((await owner('login', thief.sign(await start()))).error, /not registered/);
  assert.match((await owner('login', { ...thief.sign(await start()), id: mine.id })).error, /not valid/);
  assert.match((await owner('login', mine.sign(await start(), { flags: 1 }))).error, /check that it was you/);
  assert.match((await owner('login', mine.sign(await start(), { origin: 'https://evil.example' }))).error, /different page/);
  assert.match((await owner('login', mine.sign(await start(), { host: 'evil.example' }))).error, /different site/);
  assert.match((await owner('login', mine.sign(Buffer.from('1.2.3').toString('base64url')))).error, /too long/);
  const once = mine.sign(await start());
  const { session } = await owner('login', once);
  assert.ok(session);
  assert.match((await owner('login', once)).error, /already used/);

  // Approving.
  const first = ask(agent, '{"model":"one"}');
  const [r] = await waitingFor(session);
  assert.equal(r.text, '{"model":"one"}');
  assert.equal(seen.length, 0, 'nothing reaches the AI server before the owner says yes');
  assert.match((await owner('answer', { id: r.id, answer: 'yes' }, session)).error, /not registered/, 'a session alone cannot approve');
  assert.match((await owner('answer', { id: r.id, answer: 'yes', assertion: mine.sign(await start()) }, session)).error, /different request/);
  assert.match((await owner('answer', { id: r.id, answer: 'yes', assertion: mine.sign(r.challenge) })).error, /sign in/);
  const yes = { id: r.id, answer: 'yes', assertion: mine.sign(r.challenge) };
  assert.equal((await owner('answer', yes, session)).ok, true);
  assert.equal(await first, 'done');
  assert.deepEqual(seen, ['DELETE /api/delete {"model":"one"}']);

  // One yes is for one request.
  const again = ask(agent, '{"model":"one"}');
  const [r2] = await waitingFor(session);
  assert.match((await owner('answer', { ...yes, id: r2.id }, session)).error, /different request/);
  assert.equal(await ask(agent, '{"model":"two"}'), 'already-asking', 'one question at a time for each agent');
  assert.equal((await owner('answer', { id: r2.id, answer: 'no' }, session)).ok, true);
  assert.equal(await again, 'owner-said-no');
  assert.equal(await ask(agent, '{"model":"one"}'), 'asked-too-soon', 'an agent cannot wear the owner down');
  assert.equal(seen.length, 1);

  // The record holds a signature that anyone can check.
  const entries = fs.readFileSync(path.join(dir, 'evidence', 'log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  const e = entries.find((x) => x.approval);
  const saved = JSON.parse(fs.readFileSync(path.join(dir, 'phones.json'), 'utf8'))[0];
  const expected = await approvalChallenge({ id: e.approval.id, signer: e.signer, aud: e.aud, method: e.method, path: e.path, body: e.body });
  assert.ok(checkAssertion(e.approval, saved, [origin]).equals(expected));
  assert.match((await cli('evidence', '--data', path.join(dir, 'evidence'))).stdout, /^OK/);
  assert.ok(notices.length > 0 && notices.every((n) => !/one|did:|delete/.test(n)), 'the notice says nothing about the request');

  // Spelling the path differently does not avoid the question.
  for (const p of ['/api//delete', '/api/%64elete', '/api/x/../delete', '/API/delete', '/api/delete/']) {
    const { hostname, port } = new URL(origin);
    const proof = await signRequest(third, { url: origin, method: 'DELETE' });
    const status = await new Promise((resolve) => http.request({ hostname, port, path: p, method: 'DELETE', headers: { 'X-ACPAR-Proof': proof } }, (res) => (res.resume(), resolve(res.statusCode))).end());
    assert.equal(status, 403);
  }
  assert.equal(seen.length, 1);

  // Shutting out, stopping everyone, and removing the device.
  const last = ask(other, 'x').catch(() => 'cut');
  const [r3] = await waitingFor(session);
  await owner('answer', { id: r3.id, answer: 'block' }, session);
  assert.equal(await last, 'cut');
  assert.match((await cli('blocked', '--data', dir)).stdout, new RegExp(other.did));
  const pending = ask(third, 'y').catch(() => 'cut');
  await waitingFor(session);
  assert.equal((await owner('stop', {}, session)).ok, true);
  assert.notEqual(await pending, 'done');
  assert.equal((await owner('waiting', {}, session)).stopped, true);
  assert.match((await cli('phones', '--data', dir, '--remove', '-no-such-id')).stderr, /no device with that id/, 'an id may begin with "-"');
  assert.equal((await cli('phones', '--data', dir, '--remove', mine.id)).ok, true);
  assert.match((await owner('waiting', {}, session)).error, /sign in/, 'a removed device is out at once');
  assert.equal(seen.length, 1);
});

test('what changed while the agent waited still counts, and unseen headers are refused', async () => {
  const person = await newKey();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-wait-'));
  const port = PORT + 1;
  const at = `http://localhost:${port}`;
  const mine = phone(at);
  const child = spawn(process.execPath, ['sentry-node/server.js'], {
    env: { ...process.env, PORT: port, DATA_DIR: folder, PROTECT_URL: local(model), PUBLIC_URL: at, MANDATE_ISSUERS: person.did, APPROVE_PATHS: '/api/delete' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  test.after(() => child.kill());
  await new Promise((r) => child.stdout.once('data', r));
  await pause(1100);
  const call = async (name, data = {}, session = '') =>
    (await fetch(`${at}/acpar/owner/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${session}` }, body: JSON.stringify(data) })).json();
  await call('add', mine.register(newPhoneCode(folder), (await call('start')).challenge));
  const { session } = await call('login', mine.sign((await call('start')).challenge));
  const chain = await signMandate(person, { to: agent.did, audience: at, paths: ['/api/delete'], purpose: 'test' });
  const mandate = encodeMandate(chain);
  const url = `${at}/api/delete`;
  const go = async (body, extra = {}) => {
    const headers = { 'X-ACPAR-Proof': await signRequest(agent, { url, method: 'POST', body, mandate }), [MANDATE_HEADER]: mandate, ...extra };
    return fetch(url, { method: 'POST', body, headers });
  };
  const before = seen.length;
  for (const h of [{ 'X-HTTP-Method-Override': 'PUT' }, { 'Content-Encoding': 'deflate' }, { 'Content-Type': 'application/json; charset=utf-7' }]) {
    assert.equal((await (await go('{}', h)).json()).code, 'cannot-be-shown');
  }
  const waiting = async () => {
    for (let i = 0; i < 40; i++) {
      const { waiting: w } = await call('waiting', {}, session);
      if (w.length) return w[0];
      await pause(50);
    }
    return assert.fail('nothing is waiting');
  };
  const yes = (r) => call('answer', { id: r.id, answer: 'yes', assertion: mine.sign(r.challenge) }, session);
  const good = go('{"n":1}', { 'Content-Type': 'application/json', 'X-Secret-Extra': '1' });
  await yes(await waiting());
  assert.equal((await good).status, 200);
  assert.equal(lastHeaders['x-secret-extra'], undefined, 'headers the owner cannot see are not passed on');
  assert.equal(lastHeaders['content-type'], 'application/json');

  const late = go('{"n":2}');
  const r = await waiting();
  fs.writeFileSync(path.join(folder, 'cancelled-mandates.txt'), `${await mandateId(chain[0])}\n`);
  await yes(r);
  const answer = await late;
  assert.equal(answer.status, 403);
  assert.match((await answer.json()).reason, /cancelled/);
  assert.equal(seen.length, before + 1);
});

test('no answer means no, and an unseen request cannot be approved', async () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-ask-'));
  fs.writeFileSync(path.join(folder, 'phones.json'), '[{"id":"x"}]');
  const o = openOwner({ dir: folder, origins: [origin], held: () => null, onHold() {}, waitSeconds: 0.05 });
  const res = { destroyed: false, on() {} };
  const go = async (signer, text) => {
    const bytes = Buffer.from(text);
    return (await o.ask({ ids: [signer], signer, aud: origin, method: 'POST', path: '/p', bytes, body: await sha256Hex(bytes), res })).code;
  };
  assert.equal(await go('a', 'x'), 'waiting-for-owner');
  assert.equal(await go('a', 'x'), 'waiting-for-owner', 'the same request joins the open question');
  assert.equal(await go('a', 'y'), 'already-asking');
  assert.equal(await go('b', 'z'.repeat(20_001)), 'cannot-be-shown');
  assert.equal(await go('b', Buffer.from([0xff, 0xfe])), 'cannot-be-shown');
  for (const id of ['b', 'c', 'd', 'e']) assert.equal(await go(id, 'x'), 'waiting-for-owner');
  assert.equal(await go('f', 'x'), 'already-asking', 'agents together cannot flood the owner');
  assert.equal(showText('ok\u202egpj\u200b\ttab\nline'), 'ok\\u{202e}gpj\\u{200b}\ttab\nline');
  assert.match(newPhoneCode(folder), /^([A-Z2-9]{4}-){2}[A-Z2-9]{4}$/);
});
