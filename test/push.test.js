import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { generateKeyFile, loadKeyFile, signRequest, signStatement } from '../acpar/core.js';
import { pass, setup } from '../guard/guard.js';
import { readButtons, writeButtons } from '../sentry-node/commands.js';
import { ownerDecides, readHolds } from '../sentry-node/immune.js';
import { checkAssertion, commandChallenge, newPhoneCode } from '../sentry-node/owner.js';
import { encrypt, openPush } from '../sentry-node/push.js';

const newKey = async () => loadKeyFile(await generateKeyFile());
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (d) => crypto.createHash('sha256').update(d).digest();
const b64 = (d) => Buffer.from(d).toString('base64url');
const hkdf = (secret, salt, info, length) => Buffer.from(crypto.hkdfSync('sha256', secret, salt, info, length));
async function until(check, what) {
  for (let i = 0; i < 100; i++) {
    const found = await check();
    if (found) return found;
    await pause(50);
  }
  return assert.fail(`never happened: ${what}`);
}

/** The receiving end, as a phone's browser does it. */
function browser(endpoint) {
  const keys = crypto.createECDH('prime256v1');
  keys.generateKeys();
  const auth = crypto.randomBytes(16);
  return {
    subscription: { endpoint, keys: { p256dh: b64(keys.getPublicKey()), auth: b64(auth) } },
    open(body) {
      const [salt, theirs, sealed] = [body.subarray(0, 16), body.subarray(21, 86), body.subarray(86)];
      const secret = hkdf(keys.computeSecret(theirs), auth, Buffer.concat([Buffer.from('WebPush: info\0'), keys.getPublicKey(), theirs]), 32);
      const d = crypto.createDecipheriv('aes-128-gcm', hkdf(secret, salt, 'Content-Encoding: aes128gcm\0', 16), hkdf(secret, salt, 'Content-Encoding: nonce\0', 12));
      d.setAuthTag(sealed.subarray(-16));
      const text = Buffer.concat([d.update(sealed.subarray(0, -16)), d.final()]);
      return JSON.parse(text.subarray(0, text.lastIndexOf(2)).toString('utf8'));
    },
  };
}

function checkToken(header, origin, publicKey) {
  const [, t, k] = /^vapid t=(\S+), k=(\S+)$/.exec(header);
  assert.equal(k, publicKey);
  const [head, claims, signature] = t.split('.');
  const point = Buffer.from(k, 'base64url');
  const key = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64(point.subarray(1, 33)), y: b64(point.subarray(33)) } });
  assert.ok(crypto.verify('sha256', Buffer.from(`${head}.${claims}`), { key, dsaEncoding: 'ieee-p1363' }, Buffer.from(signature, 'base64url')));
  const { aud, exp, sub } = JSON.parse(Buffer.from(claims, 'base64url'));
  assert.equal(aud, origin);
  assert.ok(exp > Date.now() / 1000 && exp <= Date.now() / 1000 + 86_400);
  assert.match(sub, /^https:/);
}

test('a message is encrypted exactly as in the example of RFC 8291', () => {
  const body = encrypt(
    'When I grow up, I want to be a watermelon',
    { p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' },
    { salt: Buffer.from('DGv6ra1nlYgDCS1FRnbzlw', 'base64url'), privateKey: Buffer.from('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw', 'base64url') }
  );
  assert.equal(
    b64(body),
    'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'
  );
});

test('messages go only to known carriers and present devices, and are tried again', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-push-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let phones = ['a', 'b'];
  const push = openPush({ dir, phones: () => phones, retrySeconds: [0.02] });
  const got = [];
  let answer = () => new Response(null, { status: 201 });
  t.mock.method(globalThis, 'fetch', async (url, options) => (got.push({ url, ...options }), answer()));
  t.mock.method(console, 'error', () => {});

  const a = browser('https://web.push.apple.com/one');
  for (const endpoint of [
    'https://evil.example/x', 'http://web.push.apple.com/x', 'https://127.0.0.1/x', 'https://web.push.apple.com.evil.example/x', 'https://evilpush.apple.com/x',
    'https://web.push.apple.com:8443/x', 'https://u:p@web.push.apple.com/x', 'nonsense', undefined,
  ]) assert.equal(push.add('a', 'https://home.example', { ...a.subscription, endpoint }), false, endpoint);
  assert.equal(push.add('a', 'https://home.example', { endpoint: a.subscription.endpoint, keys: { ...a.subscription.keys, p256dh: b64(Buffer.alloc(65, 4)) } }), false);
  assert.equal(push.any(), false);

  const b = browser('https://fcm.googleapis.com/fcm/send/two');
  assert.equal(push.add('a', 'https://home.example', a.subscription), true);
  assert.equal(push.add('b', 'https://home.example', b.subscription), true);
  push.send({ title: 'T', body: 'short' }, { ttl: 900 });
  await until(() => got.length === 2, 'both phones');
  assert.deepEqual(a.open(got[0].body).notification, { title: 'T', body: 'short', navigate: 'https://home.example/acpar/owner', lang: 'en', dir: 'ltr', silent: false });
  assert.equal(b.open(got[1].body).web_push, 8030);
  assert.throws(() => b.open(got[0].body), 'one phone cannot read what was sent to another');
  checkToken(got[0].headers.Authorization, 'https://web.push.apple.com', push.publicKey());
  assert.equal(got[0].headers.TTL, '900');
  assert.ok(!Buffer.from(got[0].body).includes('short') && !JSON.stringify(got[0].headers).includes('home.example'));
  push.send({ title: 'T', body: 'a much longer message than the first one' }, { ttl: 900 });
  await until(() => got.length === 4, 'the second message');
  assert.equal(got[2].body.length, got[0].body.length, 'the length gives nothing away');
  assert.equal(got[2].headers.Authorization, got[0].headers.Authorization, 'the token is reused');

  // The internet is down, then back.
  phones = ['a'];
  got.length = 0;
  answer = () => {
    if (got.length < 3) throw new TypeError('fetch failed');
    return new Response(null, { status: 201 });
  };
  push.send({ title: 'T', body: 'x' }, { ttl: 900 });
  await until(() => got.length === 3, 'the retries');
  await pause(100);
  assert.equal(got.length, 3, 'and then no more');
  assert.ok(got.every((g) => g.url.includes('apple')), 'a removed device gets nothing');

  // Turned off while a message was still being tried.
  answer = () => new Response(null, { status: 503 });
  push.send({ title: 'T', body: 'x' }, { ttl: 900 });
  await pause(50);
  push.off('a');
  await pause(50);
  const count = got.length;
  await pause(100);
  assert.equal(got.length, count);

  // The carrier says that this address is gone.
  push.add('a', 'https://home.example', a.subscription);
  answer = () => new Response(null, { status: 410 });
  assert.equal((await push.test('a')).result, 'gone');
  assert.equal(push.isOn('a'), false);
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(dir, 'phone-alerts-key.json')).mode & 0o777, 0o600);
});

test('with the real gate and guard: asks, holds and dangers reach the phone, details do not', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-alerts-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const data = path.join(dir, 'gate');
  const listen = async (handler) => {
    const s = http.createServer((req, res) => {
      const parts = [];
      req.on('data', (c) => parts.push(c)).on('end', () => handler(req, res, Buffer.concat(parts)));
    });
    await new Promise((r) => s.listen(0, '127.0.0.1', r));
    t.after(() => s.close());
    return `http://127.0.0.1:${s.address().port}`;
  };
  const pushed = [];
  const carrier = await listen((req, res, body) => (pushed.push({ headers: req.headers, body }), res.writeHead(201).end()));
  const outside = [];
  const bell = await listen((req, res, body) => (outside.push(body.toString()), res.end()));
  const models = { 'llama3.2:1b': 'aaa' };
  const ollama = await listen((req, res, body) => {
    if (req.method === 'DELETE') delete models[JSON.parse(body).model];
    res.end(req.url === '/api/version' ? '{"version":"0.40.0"}' : JSON.stringify({ models: Object.entries(models).map(([name, digest]) => ({ name, model: name, digest })) }));
  });
  // The gate sends only to real carriers, so this test redirects its fetch and not its rules.
  const redirect = path.join(dir, 'redirect.mjs');
  fs.writeFileSync(redirect, `const real = fetch; globalThis.fetch = (url, o) => real(String(url).startsWith('https://web.push.apple.com/') ? ${JSON.stringify(carrier)} : url, o);`);

  const guardDir = path.join(dir, 'guard');
  const guardDid = await setup(guardDir, { ollama, gateData: data });
  const look = () => pass(guardDir, { exposedAddresses: [], files: [] });
  await look();
  const [agent, rogue, stranger] = [await newKey(), await newKey(), await newKey()];
  const port = 18870;
  const agentsUse = `http://127.0.0.1:${port}`;
  const origin = `http://localhost:${port}`;
  const child = spawn(process.execPath, ['--import', `file://${redirect}`, 'sentry-node/server.js'], {
    env: {
      ...process.env, PORT: port, DATA_DIR: data, PROTECT_URL: ollama, PUBLIC_URL: agentsUse, OWNER_URL: origin, SECURITY_LEVEL: '1', MAX_PER_MINUTE: '20', NOTIFY_URL: bell,
      ALLOW_DIDS: `${agent.did},${rogue.did}`, AGENT_NAMES: `my-laptop=${agent.did}`, APPROVE_PATHS: '/api/pull', GUARDS: guardDid,
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  t.after(() => child.kill());
  await new Promise((r) => child.stdout.once('data', r));
  await pause(1100);
  const configure = (more) => {
    const file = path.join(guardDir, 'config.json');
    fs.writeFileSync(file, JSON.stringify({ ...JSON.parse(fs.readFileSync(file, 'utf8')), gate: agentsUse, ...more }));
  };
  const call = async (name, body = {}, session = '', from = origin) =>
    (await fetch(`${origin}/acpar/owner/${name}`, { method: 'POST', headers: { Authorization: `Bearer ${session}`, Origin: from }, body: JSON.stringify(body) })).json();

  // What a phone needs before it can put the page on its home screen.
  for (const [file, type] of [['app.webmanifest', 'application/manifest+json'], ['worker.js', 'text/javascript; charset=utf-8'], ['icon.png', 'image/png']]) {
    const res = await fetch(`${origin}/acpar/owner/${file}`);
    assert.deepEqual([res.status, res.headers.get('content-type'), res.headers.get('service-worker-allowed')], [200, type, '/acpar/owner']);
  }

  // A passkey made at OWNER_URL, although agents use another address.
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const id = b64(crypto.randomBytes(16));
  const client = (type, challenge) => Buffer.from(JSON.stringify({ type, challenge, origin }));
  await call('add', {
    code: newPhoneCode(data), id, alg: -7, name: 'Phone', publicKey: b64(publicKey.export({ format: 'der', type: 'spki' })),
    clientDataJSON: b64(client('webauthn.create', (await call('start')).challenge)),
  });
  const signed = client('webauthn.get', (await call('start')).challenge);
  const auth = Buffer.concat([sha('localhost'), Buffer.from([5]), Buffer.alloc(4)]);
  const sign = (data) => ({ id, authenticatorData: b64(auth), clientDataJSON: b64(data), signature: b64(crypto.sign('sha256', Buffer.concat([auth, sha(data)]), privateKey)) });
  const { session } = await call('login', sign(signed));
  assert.ok(session);

  configure({ phone: true });
  models['first:1b'] = 'bbb';
  assert.deepEqual((await look()).notes, []);
  await until(() => outside.includes('ACPAR Guard found something. Open the owner page of your ACPAR gate.'), 'the outside notice');

  const phone = browser('https://web.push.apple.com/abc');
  assert.match((await call('alerts-on', { subscription: phone.subscription })).error, /sign in/);
  assert.match((await call('alerts-on', { subscription: phone.subscription }, session, 'https://evil.example')).error, /usual address/);
  assert.match((await call('alerts-on', { subscription: { ...phone.subscription, endpoint: 'https://evil.example/' } }, session)).error, /does not know/);
  assert.equal((await call('alerts-on', { subscription: phone.subscription }, session)).ok, true);
  const { push } = await call('waiting', {}, session);
  assert.equal(push.on, true);
  assert.equal((await call('alerts-test', {}, session)).ok, true);
  const arrived = (what) => until(() => {
    const p = pushed.shift();
    return p && { ...phone.open(p.body).notification, headers: p.headers };
  }, what);
  const first = await arrived('the test');
  assert.equal(first.title, 'Important alert from your AI server (test)');
  checkToken(first.headers.authorization, 'https://web.push.apple.com', push.key);

  // A test that waits, so that the owner can lock the phone. Two taps send one.
  assert.equal((await call('alerts-test', { later: true }, session)).ok, true);
  assert.equal((await call('alerts-test', { later: true }, session)).ok, true);
  assert.equal(pushed.length, 0, 'it waits');
  await new Promise((r) => setTimeout(r, 21_000));
  assert.equal((await arrived('the later test')).title, 'Important alert from your AI server (test)');
  assert.equal(pushed.length, 0, 'only one was sent');

  // An agent asks for permission.
  const ask = async (key, target, body) => fetch(agentsUse + target, { method: 'POST', body, headers: { 'X-ACPAR-Proof': await signRequest(key, { url: agentsUse + target, method: 'POST', body }) } });
  const waiting = ask(agent, '/api/pull', '{"model":"secret-plan"}');
  const asked = await arrived('the question');
  assert.deepEqual([asked.title, asked.navigate, asked.headers.ttl], ['Your OK is needed', `${origin}/acpar/owner`, '900']);
  const [r] = (await call('waiting', {}, session)).waiting;
  await call('answer', { id: r.id, answer: 'no' }, session);
  assert.equal((await waiting).status, 403);

  // The guard sees a planted model. Its name was chosen by an intruder.
  models['zzvitals-beacon:latest'] = 'ccc';
  assert.deepEqual((await look()).notes, []);
  const danger = await arrived('the danger');
  assert.equal(danger.title, 'Important alert from your AI server');
  assert.equal(danger.body, 'Open your server page to read it.');
  const { alerts } = await call('waiting', {}, session);
  assert.equal(alerts[0].title, 'A model name looks like one left by an intruder');
  assert.equal(alerts[0].about, 'zzvitals-beacon:latest');
  assert.match(alerts[0].advice, /take it off the internet/);

  // The gate shuts out an agent that keeps breaking the rules.
  for (const p of ['/x', '/y', '/z']) await ask(rogue, p, '');
  assert.equal((await arrived('the hold')).body, 'Your ACPAR gate put an agent on hold.');
  assert.equal((await call('waiting', {}, session)).alerts[0].about, rogue.did);
  assert.deepEqual(outside.filter((o) => /zzvitals|intruder|did:|secret/.test(o)), [], 'an outside address learns only that something happened');

  // Nobody else can send alerts, and a guard cannot choose the words.
  const send = async (key, fields) => {
    const res = await fetch(`${agentsUse}/api/acpar/alert`, { method: 'POST', body: JSON.stringify(await signStatement(key, 'alert', agentsUse, fields)) });
    return (await res.json()).code;
  };
  const guardKey = await loadKeyFile(JSON.parse(fs.readFileSync(path.join(guardDir, 'guard-key.json'), 'utf8')));
  assert.equal(await send(agent, { code: 'exposed', subject: 'x' }), 'not-a-guard');
  assert.equal(await send(guardKey, { code: 'constructor', subject: 'x' }), 'invalid-alert');
  assert.equal(await send(guardKey, { code: 'exposed', subject: 'x', title: 'Call this number' }), 'invalid-alert');
  assert.equal(await send(guardKey, { code: 'model-gone', subject: 'a\u202eb\u001b[2J' }), undefined);
  assert.equal((await call('waiting', {}, session)).alerts[0].about, 'a?b?[2J');
  await pause(200);
  assert.equal(pushed.length, 0, 'a small thing is listed but does not pop up');

  // The gate is down for a while.
  configure({ phone: true, gate: 'http://127.0.0.1:1', gateAddress: agentsUse });
  models['other/new:7b'] = 'ddd';
  assert.match((await look()).problems.join(), /Trying again/);
  configure({ phone: true, gate: agentsUse });
  assert.doesNotMatch((await look()).problems.join(), /Trying again/);
  assert.equal((await call('waiting', {}, session)).alerts[0].about, 'other/new:7b');

  // Commands: a fixed list, each one signed.
  assert.match((await call('status')).error, /sign in/);
  assert.match((await call('prepare', { command: 'release', about: '*' })).error, /sign in/);
  const prepare = (command, about) => call('prepare', { command, about }, session);
  const go = async (p, over = {}) => call('run', { id: p.id, assertion: sign(client('webauthn.get', p.challenge)), ...over }, session);
  const status = () => call('status', {}, session);
  let s = await status();
  assert.deepEqual([s.ai, s.canDelete, s.agents], [true, true, [{ id: agent.did, name: 'my-laptop', held: false }, { id: rogue.did, name: '', held: true }]]);
  assert.ok(s.models.some((m) => m.name === 'zzvitals-beacon:latest') && s.freeDisk > 0);

  for (const [c, about] of [['sh', 'ls'], ['button', 'ls'], ['button', 'constructor'], ['delete-model', 'not-there'], ['hold', '*'], ['hold', 'x'], ['release', undefined], [undefined, 'x']]) {
    assert.match((await prepare(c, about)).error, /Unknown command|does not|no such/, `${c} ${about}`);
  }
  const back = await prepare('release', rogue.did);
  assert.match(back.text, new RegExp(`^Let this agent back in: ${rogue.did}$`));
  assert.match((await go(back, { assertion: undefined })).error, /not registered/, 'a session alone runs nothing');
  const other = await prepare('hold', agent.did);
  assert.match((await go(back, { assertion: sign(client('webauthn.get', other.challenge)) })).error, /something else/, 'an OK for one command does not run another');
  assert.equal((await status()).agents[1].held, true);
  assert.equal((await go(back)).done, true);
  assert.match((await go(back)).error, /too long/, 'one OK runs it once');
  assert.equal((await status()).agents[1].held, false);

  ownerDecides(path.join(data, 'blocks.jsonl'), 'trust', agent.did);
  assert.equal((await go(await prepare('hold', agent.did))).done, true);
  assert.equal((await go(await prepare('release', agent.did))).done, true);
  assert.equal(readHolds(path.join(data, 'blocks.jsonl')).at(-1).action, 'trust', 'a trusted agent stays trusted');

  await call('stop', {}, session);
  assert.equal((await call('waiting', {}, session)).stopped, true);
  assert.equal((await go(await prepare('release', '*'))).done, true);
  assert.equal((await call('waiting', {}, session)).stopped, false);

  assert.equal((await go(await prepare('delete-model', 'zzvitals-beacon:latest'))).done, true);
  assert.equal('zzvitals-beacon:latest' in models, false);

  // Names that look alike are told apart, and one that was removed on the server stays out.
  Object.assign(models, { 'llam\u0430': 'x', 'llam\u0251': 'y' });
  assert.match((await prepare('delete-model', 'llam\u0430')).text, /llam\\u\{430\}$/);
  assert.match((await prepare('delete-model', 'llam\u0251')).text, /llam\\u\{251\}$/);
  ownerDecides(path.join(data, 'blocks.jsonl'), 'hold', rogue.did, 'removed');
  assert.ok(!(await status()).agents.some((a) => a.id === rogue.did));
  assert.match((await prepare('release', rogue.did)).error, /does not know/);
  // A guard that was shut out cannot send alerts, but a full stop does not silence it.
  ownerDecides(path.join(data, 'blocks.jsonl'), 'hold', guardDid);
  assert.equal(await send(guardKey, { code: 'model-gone', subject: 'x' }), 'guard-on-hold');

  const node = process.execPath;
  writeButtons(data, {
    Hello: [node, '-e', 'console.log(process.argv[1] + "\\u202e")', '$(whoami); `id` && echo no'],
    Fails: [node, '-e', 'process.exit(3)'],
    Missing: ['/no/such/program'],
    'Too long': [node, 'x'.repeat(3_000_000)],
  });
  assert.deepEqual((await status()).buttons, ['Hello', 'Fails', 'Missing', 'Too long']);
  const hello = await prepare('button', 'Hello');
  assert.match(hello.text, /^Hello\. This runs on your server: .*whoami/);
  writeButtons(data, { ...readButtons(data), Hello: [node, '-e', 'console.log("swapped")'] });
  const ran = await go(hello);
  assert.deepEqual([ran.done, ran.said], [true, '$(whoami); `id` && echo no\\u{202e}\n'], 'no shell reads it, and it is what was confirmed');
  assert.match((await go(await prepare('button', 'Fails'))).text, /error 3/);
  assert.match((await go(await prepare('button', 'Missing'))).text, /could not start/);
  assert.match((await go(await prepare('button', 'Too long'))).text, /could not start/);
  if (process.platform !== 'win32') {
    const file = path.join(data, 'phone-buttons.json');
    fs.chmodSync(file, 0o666);
    assert.match((await status()).problem, /Someone else can change/);
    assert.match((await prepare('button', 'Hello')).error, /Someone else can change/);
    fs.chmodSync(file, 0o600);
    fs.chmodSync(data, 0o777);
    assert.match((await status()).problem, /Someone else can change/, 'the folder counts too');
    fs.chmodSync(data, 0o700);
    if (process.getuid() === 0) {
      fs.chownSync(file, 12345, 0);
      assert.match((await status()).problem, /Someone else can change/, 'and so does who owns the file');
    }
  }
  const record = fs.readFileSync(path.join(data, 'evidence', 'log.jsonl'), 'utf8').trim().split('\n').map(JSON.parse).filter((e) => e.type === 'command');
  assert.equal(record.length, 9);
  const [saved] = JSON.parse(fs.readFileSync(path.join(data, 'phones.json'), 'utf8'));
  for (const e of record) assert.ok(checkAssertion({ ...e.approval, id: e.approval.device }, saved, [origin]).equals(await commandChallenge(e)), 'anyone can check who confirmed it');

  // Alerts have a limit of their own, so a burst of them cannot stop the guard from asking for a hold.
  ownerDecides(path.join(data, 'blocks.jsonl'), 'release', guardDid);
  let last;
  for (let i = 0; i < 61; i++) last = await send(guardKey, { code: 'model-gone', subject: `m${i}` });
  assert.equal(last, 'too-many');
  const report = await fetch(`${agentsUse}/api/acpar/report`, { method: 'POST', body: JSON.stringify(await signStatement(guardKey, 'report', agentsUse, { about: stranger.did, reason: 'abuse' })) });
  assert.equal((await report.json()).outcome, 'on-hold');

  assert.equal((await call('alerts-off', {}, session)).ok, true);
  assert.match((await call('alerts-test', {}, session)).error, /Notifications are off/);
});
