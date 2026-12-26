import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { generateKeyFile, loadKeyFile, signRequest, signStatement } from '../acpar/core.js';
import { pass, setup } from '../guard/guard.js';
import { readColor, setColor } from '../sentry-node/color.js';
import { newPhoneCode } from '../sentry-node/owner.js';

const newKey = async () => loadKeyFile(await generateKeyFile());
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-color-'));
const cli = (...args) => new Promise((resolve) => execFile(process.execPath, ['acpar/cli.js', ...args], (err, stdout, stderr) => resolve({ ok: !err, stdout, stderr })));
const seen = [];
const model = http.createServer((req, res) => {
  seen.push(req.url);
  req.resume();
  res.write('start ');
  if (!/slow/.test(req.url)) return res.end('end');
  const timer = setInterval(() => res.write('x'), 50);
  res.on('close', () => clearInterval(timer));
});
await new Promise((r) => model.listen(0, '127.0.0.1', r));
const children = [];
test.after(() => {
  children.forEach((c) => c.kill());
  model.close();
  model.closeAllConnections();
});

let nextPort = 18900;
async function start(env, dir = temp()) {
  const port = nextPort++;
  const url = `http://127.0.0.1:${port}`;
  const child = spawn(process.execPath, ['sentry-node/server.js'], {
    env: { ...process.env, PORT: port, DATA_DIR: dir, PROTECT_URL: `http://127.0.0.1:${model.address().port}`, ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  children.push(child);
  const log = [];
  child.stdout.on('data', (d) => log.push(String(d)));
  await new Promise((r) => child.stdout.once('data', r));
  await pause(1100); // proofs dated in the second the gate started are refused
  const ask = async (key, target = '/api/tags', method = 'GET') => fetch(url + target, { method, headers: { 'X-ACPAR-Proof': await signRequest(key, { url: url + target, method }) } });
  const status = async (...args) => {
    const res = await ask(...args);
    await res.text();
    return res.status;
  };
  const yellow = async (key, code, extra = {}, type = 'yellow') => {
    const res = await fetch(`${url}/api/acpar/${type}`, { method: 'POST', body: JSON.stringify(await signStatement(key, type, url, { code, ...extra })) });
    const j = await res.json();
    return j.outcome || j.code;
  };
  return { url, dir, child, log, ask, status, yellow };
}

test('a color steps down by itself, and a damaged file counts as red', () => {
  const dir = temp();
  assert.equal(readColor(dir).color, 'green');
  const file = path.join(dir, 'alert-color.json');
  const at = Math.floor(Date.now() / 1000);
  const write = (color, until) => fs.writeFileSync(file, JSON.stringify({ color, by: 'owner', reason: '', at, until }));
  write('red', at + 10);
  assert.equal(readColor(dir).color, 'red');
  write('red', at - 10);
  assert.deepEqual([readColor(dir).color, readColor(dir).until], ['yellow', at - 10 + 72 * 3600]);
  write('red', at - 73 * 3600);
  assert.equal(readColor(dir).color, 'green');
  write('yellow', at - 1);
  assert.equal(readColor(dir).color, 'green');
  for (const bad of ['', '{', 'null', '{"color":"blue"}', '{"color":"yellow"}', '{"color":"red","until":"x"}']) {
    fs.writeFileSync(file, bad);
    assert.deepEqual([readColor(dir).color, readColor(dir).until], ['red', null], bad);
  }
  setColor(dir, 'green');
  assert.equal(readColor(dir).color, 'green');
  assert.throws(() => setColor(dir, 'blue'));
  assert.throws(() => setColor(dir, 'red', { hours: 0 }));
  assert.throws(() => setColor(dir, 'red', { hours: NaN }));
});

test('yellow and red close what they say, and nothing the owner needs', async () => {
  const [a, stranger] = [await newKey(), await newKey()];
  const g = await start({ ALLOW_DIDS: a.did, ALLOW_PATHS: 'all', EVIDENCE: '1' });
  const token = fs.readFileSync(path.join(g.dir, 'registration-token'), 'utf8');
  assert.equal(await g.status(a, '/api/pull', 'POST'), 200, 'open on green, because this owner opened every path');
  const slow = await g.ask(a, '/api/pull?slow', 'POST');
  const slowEnd = slow.text().then(() => 'ended', () => 'cut');
  const mine = await g.ask(a, '/api/chat?slow', 'POST');
  let mineCut = false;
  mine.text().catch(() => (mineCut = true));

  assert.match((await cli('color', 'yellow', '--data', g.dir)).stdout, /YELLOW until/);
  assert.equal(await Promise.race([slowEnd, pause(3000)]), 'cut', 'a model change in progress is cut');
  assert.equal(await g.status(a, '/api/chat', 'POST'), 200);
  assert.equal(await g.status(a, '/v1/audio/speech', 'POST'), 200, 'other work goes on');
  const before = seen.length;
  for (const p of ['/api/pull', '/api/delete', '/api/pull/', '/api/%70ull', '//api/pull', '/api/chat/../pull', '/API/PULL', '/api/blobs/sha256:00', '/api/./pull', '/api%2fpull', '/api\\pull?x', '/%zz']) {
    const res = await g.ask(a, p, 'POST').catch(() => null);
    if (res) assert.ok([400, 403].includes(res.status), p);
  }
  assert.equal(seen.length, before, 'nothing reached the AI server');
  const join = async () => {
    const body = JSON.stringify(await signStatement(stranger, 'register', g.url, { name: 'n', operator: 'o', model: 'm', weights: `sha256:${'0'.repeat(64)}`, scope: [] }));
    return fetch(`${g.url}/api/acpar/register`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body });
  };
  assert.equal((await join()).status, 403, 'nobody new, even with the token');

  await cli('color', 'red', '--data', g.dir);
  assert.equal(await g.status(a, '/v1/audio/speech', 'POST'), 403);
  assert.equal(await g.status(a, '/api/chat', 'POST'), 200, 'ordinary questions still work');
  await pause(1300);
  assert.equal(mineCut, false, 'an ordinary answer is never cut');

  await cli('color', 'green', '--data', g.dir);
  await pause(1300);
  assert.equal(await g.status(a, '/api/pull', 'POST'), 200);
  assert.equal((await join()).status, 200);
  assert.equal(await g.status(stranger), 200);
  const lines = fs.readFileSync(path.join(g.dir, 'evidence', 'log.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.deepEqual(lines.filter((l) => l.type === 'color').map((l) => l.color), ['yellow', 'red', 'green']);
  assert.ok((await cli('evidence', '--data', path.join(g.dir, 'evidence'))).ok, 'the record still checks out');
  assert.equal((await cli('color', 'blue', '--data', g.dir)).ok, false);
});

test('on alert, agents known only to another registry wait outside, and slowing down is not a crime', async () => {
  const [a, far] = [await newKey(), await newKey()];
  const other = await start({ PUBLIC_REGISTRY: '1', PROTECT_URL: '' });
  const token = fs.readFileSync(path.join(other.dir, 'registration-token'), 'utf8');
  const body = JSON.stringify(await signStatement(far, 'register', other.url, { name: 'n', operator: 'o', model: 'm', weights: `sha256:${'0'.repeat(64)}`, scope: [] }));
  assert.equal((await fetch(`${other.url}/api/acpar/register`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body })).status, 200);
  const g = await start({ ALLOW_DIDS: a.did, UPSTREAM_REGISTRY_URL: other.url, MAX_PER_MINUTE: '20', EVIDENCE: '1' });
  const res = await g.ask(far, '/api/chat?slow');
  assert.equal(res.status, 200);
  const end = res.text().then(() => 'ended', () => 'cut');
  setColor(g.dir, 'yellow');
  assert.equal(await Promise.race([end, pause(3000)]), 'cut');
  assert.equal(await g.status(far), 403);
  if (Date.now() % 60_000 > 50_000) await pause(60_100 - (Date.now() % 60_000)); // stay within one minute
  const got = [];
  for (let i = 0; i < 14; i++) got.push(await g.status(a));
  assert.deepEqual(got, [...Array(10).fill(200), ...Array(4).fill(429)]);
  const log = fs.readFileSync(path.join(g.dir, 'evidence', 'log.jsonl'), 'utf8');
  assert.match(log, /alert-too-many/);
  assert.doesNotMatch(log, /"too-many"/, 'the guard does not count these as a runaway');
  setColor(g.dir, 'green');
  assert.equal(await g.status(a), 200);
  assert.equal(await g.status(far), 200);
});

test('a guard can only ask for yellow, and cannot overrule the owner for long', async () => {
  const [a, guard, stranger] = [await newKey(), await newKey(), await newKey()];
  const g = await start({ ALLOW_DIDS: a.did, GUARDS: guard.did, SECURITY_LEVEL: '1' });
  const now = () => readColor(g.dir);
  assert.equal(await g.yellow(stranger, 'agent-snoop'), 'not-a-guard');
  assert.equal(await g.yellow(a, 'agent-snoop'), 'not-a-guard');
  for (const code of ['model-new', 'model-changed', 'constructor', 'made-up']) assert.equal(await g.yellow(guard, code), 'invalid-yellow', code);
  assert.equal(await g.yellow(guard, 'agent-snoop', { color: 'red' }), 'invalid-yellow');
  assert.equal(now().color, 'green');

  const signed = JSON.stringify(await signStatement(guard, 'yellow', g.url, { code: 'planted-model' }));
  const send = async (body, call = 'yellow') => (await fetch(`${g.url}/api/acpar/${call}`, { method: 'POST', body })).json();
  assert.equal((await send(signed, 'alert')).code, 'invalid-alert', 'one kind of message cannot pass for the other');
  assert.equal((await send(signed)).outcome, 'yellow');
  assert.deepEqual([now().color, now().by, now().reason], ['yellow', guard.did, 'planted-model']);
  setColor(g.dir, 'green');
  assert.equal((await send(signed)).code, 'already-used', 'a copy does nothing');

  setColor(g.dir, 'red');
  const red = now().until;
  assert.equal(await g.yellow(guard, 'agent-snoop'), 'already');
  assert.deepEqual([now().color, now().until], ['red', red], 'yellow never softens red');
  setColor(g.dir, 'yellow', { hours: 200 });
  assert.equal(await g.yellow(guard, 'agent-snoop'), 'already');
  assert.ok(now().until > Date.now() / 1000 + 199 * 3600, "never shortens the owner's choice");

  for (const expected of ['yellow', 'yellow', 'limit-reached']) {
    setColor(g.dir, 'green');
    assert.equal(await g.yellow(guard, 'agent-snoop'), expected);
  }
  assert.equal(now().color, 'green');
  await cli('block', '--data', g.dir, '--about', guard.did);
  assert.equal(await g.yellow(guard, 'agent-snoop'), 'guard-on-hold');
});

test('a color survives a restart, and an unreadable one closes everything but questions', async () => {
  const a = await newKey();
  const g = await start({ ALLOW_DIDS: a.did, ALLOW_PATHS: 'all' });
  setColor(g.dir, 'red');
  g.child.kill();
  const again = await start({ ALLOW_DIDS: a.did, ALLOW_PATHS: 'all' }, g.dir);
  assert.equal(await again.status(a, '/api/pull', 'POST'), 403);
  setColor(g.dir, 'green');
  assert.equal(await again.status(a, '/api/pull', 'POST'), 200);
  fs.writeFileSync(path.join(g.dir, 'alert-color.json'), 'damaged');
  assert.equal(await again.status(a, '/api/pull', 'POST'), 403);
  assert.equal(await again.status(a, '/api/chat', 'POST'), 200);
  assert.match((await cli('color', '--data', g.dir)).stdout, /cannot be read/);
});

test('with the real guard: off by default, then a snooping agent turns the server yellow', async () => {
  const [bad, good] = [await newKey(), await newKey()];
  const dir = temp();
  const guard = path.join(dir, 'guard');
  const data = path.join(dir, 'gate');
  const did = await setup(guard, { ollama: `http://127.0.0.1:${model.address().port}`, gateData: data });
  const g = await start({ ALLOW_DIDS: `${bad.did},${good.did}`, GUARDS: did, SECURITY_LEVEL: '1' }, data);
  const file = path.join(guard, 'config.json');
  const set = (more) => fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), ...more }));
  const look = () => pass(guard, { exposedAddresses: [], files: [] });
  set({ gate: g.url, gateAddress: g.url });
  await look();
  assert.equal(await g.status(bad, '/.ssh/id_rsa'), 403);
  assert.ok((await look()).alerts.some((x) => x.code === 'agent-snoop'));
  assert.equal(readColor(data).color, 'green', 'off by default');

  set({ yellow: true, gate: 'http://127.0.0.1:1' });
  assert.equal(await g.status(good, '/.aws/credentials'), 403);
  assert.ok((await look()).problems.some((p) => /did not take the yellow alert/.test(p)));
  set({ gate: g.url });
  assert.ok((await look()).notes.some((n) => /is on yellow alert/.test(n)), 'tried again until the gate answered');
  assert.equal(readColor(data).color, 'yellow');
  setColor(data, 'green');
  await look();
  assert.equal(readColor(data).color, 'green', 'the same finding does not undo the owner');
});

test('from the phone: stricter is one tap, less strict needs the passkey, and red beats an earlier yes', async (t) => {
  const outside = [];
  const bell = http.createServer((req, res) => {
    req.on('data', (d) => outside.push(String(d)));
    res.end();
  });
  await new Promise((r) => bell.listen(0, '127.0.0.1', r));
  t.after(() => bell.close());
  const a = await newKey();
  const origin = `http://localhost:${nextPort}`;
  const g = await start({ ALLOW_DIDS: a.did, ALLOW_PATHS: '/api/chat,/api/pull', OWNER_URL: origin, NOTIFY_URL: `http://127.0.0.1:${bell.address().port}` });
  const sha = (d) => crypto.createHash('sha256').update(d).digest();
  const b64 = (d) => Buffer.from(d).toString('base64url');
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = b64(crypto.randomBytes(16));
  const client = (type, challenge) => Buffer.from(JSON.stringify({ type, challenge, origin }));
  const auth = Buffer.concat([sha('localhost'), Buffer.from([5]), Buffer.alloc(4)]);
  const sign = (challenge) => {
    const data = client('webauthn.get', challenge);
    return { id, authenticatorData: b64(auth), clientDataJSON: b64(data), signature: b64(crypto.sign('sha256', Buffer.concat([auth, sha(data)]), privateKey)) };
  };
  let session = '';
  const call = async (name, body = {}) => (await fetch(`${origin}/acpar/owner/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${session}` }, body: JSON.stringify(body) })).json();
  await call('add', { code: newPhoneCode(g.dir), id, alg: -7, name: 'Phone', publicKey: b64(publicKey.export({ format: 'der', type: 'spki' })), clientDataJSON: b64(client('webauthn.create', (await call('start')).challenge)) });
  assert.match((await call('raise', { color: 'yellow' })).error, /sign in/);
  session = (await call('login', sign((await call('start')).challenge))).session;
  const color = async () => (await call('waiting')).color.color;
  const waiting = async () => {
    for (let i = 0; i < 60; i++) {
      const [r] = (await call('waiting')).waiting;
      if (r) return r;
      await pause(50);
    }
    return assert.fail('nothing is waiting');
  };

  assert.equal(await color(), 'green');
  assert.equal((await call('raise', { color: 'yellow' })).ok, true);
  assert.equal(await color(), 'yellow');
  for (const c of ['yellow', 'green', 'blue', undefined, ['red']]) assert.equal((await call('raise', { color: c })).ok, false, String(c));
  assert.equal((await call('waiting')).alerts[0].title, 'Your server is on yellow alert');

  // A path that was simply open now needs a yes.
  let asked = g.status(a, '/api/pull', 'POST');
  let r = await waiting();
  await call('answer', { id: r.id, answer: 'yes', assertion: sign(r.challenge) });
  assert.equal(await asked, 200);

  asked = g.status(a, '/api/pull', 'POST');
  r = await waiting();
  assert.equal((await call('raise', { color: 'red' })).ok, true);
  await call('answer', { id: r.id, answer: 'yes', assertion: sign(r.challenge) });
  assert.equal(await asked, 403, 'red came after the question');

  assert.match((await call('prepare', { command: 'color', about: 'blue' })).error, /Unknown/);
  const down = await call('prepare', { command: 'color', about: 'green' });
  assert.equal((await call('run', { id: down.id })).ok, false);
  assert.equal(await color(), 'red', 'a session alone does not lower it');
  assert.equal((await call('run', { id: down.id, assertion: sign(down.challenge) })).done, true);
  assert.equal(await color(), 'green');
  assert.ok(outside.some((o) => o === 'Your ACPAR gate changed its alert color. Open its owner page.'), outside.join());
});
