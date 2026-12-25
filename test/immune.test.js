import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startConnector } from '../acpar/connect.js';
import { generateKeyFile, loadKeyFile, signRequest, signStatement } from '../acpar/core.js';
import { BADGE_HEADER, encodeBadge, signBadge } from '../acpar/badge.js';
import { encodeMandate, MANDATE_HEADER, signMandate } from '../acpar/mandates.js';
import { signWarnings } from '../acpar/warnings.js';
import { openImmune, ownerDecides, readHolds } from '../sentry-node/immune.js';

const newKey = async () => loadKeyFile(await generateKeyFile());
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const cli = (...args) =>
  new Promise((resolve) => execFile(process.execPath, ['acpar/cli.js', ...args], (err, stdout, stderr) => resolve({ ok: !err, stdout, stderr })));

const model = http.createServer((req, res) => {
  req.resume();
  res.write('start ');
  if (req.url !== '/api/chat') return res.end('end');
  const timer = setInterval(() => res.write('x'), 50); // an answer that never ends by itself
  res.on('close', () => clearInterval(timer));
});
await new Promise((r) => model.listen(0, '127.0.0.1', r));
let nextPort = 18800;
const children = [];
test.after(() => {
  children.forEach((c) => c.kill());
  model.close();
  model.closeAllConnections();
});

function launch(env, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-immune-'))) {
  const port = nextPort++;
  const child = spawn(process.execPath, ['sentry-node/server.js'], {
    env: { ...process.env, PORT: port, DATA_DIR: dir, PROTECT_URL: `http://127.0.0.1:${model.address().port}`, ...env },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  children.push(child);
  return { child, dir, url: `http://127.0.0.1:${port}` };
}

async function start(env, dir) {
  const gate = launch(env, dir);
  await new Promise((r) => gate.child.stdout.once('data', r));
  await pause(1100); // proofs dated in the second the gate started are refused
  const ask = async (key, target = '/api/tags', mandate) => {
    const headers = { 'X-ACPAR-Proof': await signRequest(key, { url: gate.url + target, mandate }) };
    if (mandate) headers[MANDATE_HEADER] = mandate;
    return fetch(gate.url + target, { headers });
  };
  const report = async (key, about, reason = 'abuse', extra = {}) => {
    const body = JSON.stringify(await signStatement(key, 'report', gate.url, { about: about.did ?? about, reason, ...extra }));
    return (await fetch(`${gate.url}/api/acpar/report`, { method: 'POST', body })).json();
  };
  const status = async (...args) => {
    const res = await ask(...args);
    await res.text();
    return res.status;
  };
  /** Opens an endless answer. `cut` resolves when the gate ends it. */
  const stream = async (key, mandate) => {
    const res = await ask(key, '/api/chat', mandate);
    assert.equal(res.status, 200);
    return { cut: res.text().then(() => 'ended', () => 'cut') };
  };
  return { ...gate, ask, report, status, stream };
}
const within = (promise, ms = 3000) => Promise.race([promise, pause(ms).then(() => 'still open')]);
const dids = (...keys) => keys.map((k) => k.did).join(',');

test('the owner can shut out, release and trust an agent, and stop everyone', async () => {
  const [a, b] = [await newKey(), await newKey()];
  const g = await start({ ALLOW_DIDS: dids(a, b) }); // works without a security level too
  const running = await g.stream(a);
  assert.equal((await cli('block', '--data', g.dir, '--about', a.did)).ok, true);
  assert.equal(await within(running.cut), 'cut', 'an answer in progress is cut');
  assert.equal(await g.status(a), 403);
  assert.equal(await g.status(b), 200, 'others are not affected');
  assert.match((await cli('blocked', '--data', g.dir)).stdout, new RegExp(a.did));

  await cli('block', '--data', g.dir, '--about', 'all');
  assert.equal(await g.status(b), 403);
  await cli('release', '--data', g.dir, '--about', 'all');
  assert.equal(await g.status(b), 200);
  assert.equal(await g.status(a), 403, 'ending a full stop keeps single holds');

  g.child.kill();
  const again = await start({ ALLOW_DIDS: dids(a, b) }, g.dir);
  assert.equal(await again.status(a), 403, 'a hold survives a restart');
  await cli('release', '--data', g.dir, '--about', a.did);
  assert.equal(await again.status(a), 200);

  fs.appendFileSync(path.join(g.dir, 'blocks.jsonl'), 'damaged\n');
  assert.equal(await again.status(a), 500, 'a damaged list lets nobody in');
  assert.equal((await cli('block', '--data', fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-empty-')), '--about', a.did)).ok, false, 'refuses a wrong folder');
});

test('level 1 holds an agent that keeps breaking the rules, and nobody can frame it', async () => {
  const [bad, app, trusted, stranger] = await Promise.all([1, 2, 3, 4].map(newKey));
  const g = await start({ SECURITY_LEVEL: '1', ALLOW_DIDS: dids(bad, app, trusted) });
  assert.equal(await g.status(bad, '/api/delete'), 403, 'only model paths are open by default');

  // One signed mistake, sent again and again by someone who copied it, is still one mistake.
  const copied = { 'X-ACPAR-Proof': await signRequest(app, { url: `${g.url}/api/pull` }) };
  for (let i = 0; i < 5; i++) await fetch(`${g.url}/api/pull`, { headers: copied });
  for (const p of ['/a', '/b', '/c']) await fetch(g.url + p, { headers: copied });
  for (let i = 0; i < 5; i++) await g.status(app, '/api/pull'); // an app that keeps polling one closed path
  assert.equal(await g.status(app), 200);

  const running = await g.stream(bad);
  await g.status(bad, '/api/pull');
  assert.equal(await g.status(bad), 200, 'two different tries are allowed');
  await g.status(bad, '/api/../secret/x');
  await g.status(bad, '/api/create');
  assert.equal(await within(running.cut), 'cut');
  assert.equal(await g.status(bad), 403);

  await cli('trust', '--data', g.dir, '--about', trusted.did);
  for (const p of ['/1', '/2', '/3', '/4']) await g.status(trusted, p);
  assert.equal(await g.status(trusted), 200, 'the owner has the last word');
  for (const p of ['/1', '/2', '/3', '/4']) await g.status(stranger, p);
  assert.doesNotMatch(fs.readFileSync(path.join(g.dir, 'blocks.jsonl'), 'utf8'), new RegExp(stranger.did), 'strangers cannot fill the list');

  assert.equal((await fetch(`${g.url}/api/acpar/ledger`)).status, 401, 'strangers cannot list your agents');
  assert.equal((await fetch(`${g.url}/api/acpar/health`)).status, 200);
  const { stdout } = await cli('evidence', '--data', path.join(g.dir, 'evidence'));
  assert.match(stdout, /^OK/, 'the record stays valid');
  const log = fs.readFileSync(path.join(g.dir, 'evidence', 'log.jsonl'), 'utf8');
  assert.match(log, /"type":"hold"/);
  assert.match(log, /"code":"path-not-open"/);
});

test('an agent over its limit is slowed, not shut out', async () => {
  const [busy, calm] = [await newKey(), await newKey()];
  const g = await start({ SECURITY_LEVEL: '1', ALLOW_DIDS: dids(busy, calm), MAX_PER_MINUTE: '5' });
  const seen = [];
  for (let i = 0; i < 12; i++) seen.push(await g.status(busy));
  assert.ok(seen.includes(429));
  assert.ok(seen.filter((s) => s === 200).length <= 10, 'at most two minutes of allowance');
  assert.equal(await g.status(calm), 200);
  assert.match((await cli('blocked', '--data', g.dir)).stdout, /Nobody/);
});

test('without a level, dangerous paths and the list of agents are closed too, unless the owner opens them', async () => {
  const key = await newKey();
  const safe = await start({ ALLOW_DIDS: key.did });
  assert.equal(await safe.status(key, '/api/delete'), 403);
  assert.equal(await safe.status(key), 200);
  for (const call of ['ledger', 'entries', 'inclusion?seq=1', `resolve?did=${key.did}`]) {
    assert.equal((await fetch(`${safe.url}/api/acpar/${call}`)).status, 401);
  }
  const open = await start({ ALLOW_DIDS: key.did, ALLOW_PATHS: 'all', PUBLIC_REGISTRY: '1' });
  assert.equal(await open.status(key, '/api/delete'), 200);
  assert.equal((await fetch(`${open.url}/api/acpar/ledger`)).status, 200);
});

test('a hold survives a full disk and is saved later, and the owner can still release it', async (t) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-full-')), 'blocks.jsonl');
  const [bad, other] = [(await newKey()).did, (await newKey()).did];
  const immune = openImmune({ file, strikes: true });
  const write = t.mock.method(fs, 'writeFileSync', () => {
    throw new Error('ENOSPC');
  });
  t.mock.method(console, 'error', () => {});
  for (const id of [bad, other]) for (const p of ['/a', '/b', '/c']) immune.strike(id, 'path-not-open', p);
  fs.utimesSync(file, 1, 1); // the file looks changed, so it is read again
  assert.match(immune.held(bad), /on hold/);
  write.mock.restore();
  await pause(1200);
  assert.deepEqual(readHolds(file).map((e) => [e.about, e.reason]), [[bad, 'path-not-open'], [other, 'path-not-open']]);
  ownerDecides(file, 'release', bad);
  assert.equal(immune.held(bad), null);
  assert.match(immune.held(other), /on hold/);
});

test('a caller that left early is not remembered', () => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-left-')), 'blocks.jsonl');
  const immune = openImmune({ file });
  let cuts = 0;
  const response = (destroyed) => ({ destroyed, on() {}, destroy: () => cuts++ });
  immune.track(response(true), ['x']);
  immune.cut('x');
  assert.equal(cuts, 0);
  immune.track(response(false), ['x']);
  immune.cut('x');
  assert.equal(cuts, 1);
});

test('reports: two reporters must agree, a guard is enough, and neither can shut out what the owner protects', async () => {
  const [guard, r1, r2, r3, bad, liar, trusted, plain, ...many] = await Promise.all(Array.from({ length: 13 }, newKey));
  const g = await start({
    SECURITY_LEVEL: '1',
    ALLOW_DIDS: dids(r1, r2, r3, bad, liar, trusted, plain, ...many),
    GUARDS: guard.did,
    REPORTERS: dids(r1, r2, r3),
  });
  assert.equal((await g.report(r1, bad)).outcome, 'noted');
  assert.equal((await g.report(r1, bad)).outcome, 'noted', 'one voice repeated is still one voice');
  assert.equal((await g.report(plain, bad)).code, 'not-a-reporter');
  assert.equal(await g.status(bad), 200);
  const running = await g.stream(bad);
  assert.equal((await g.report(r2, bad)).outcome, 'on-hold');
  assert.equal(await within(running.cut), 'cut');
  assert.equal(await g.status(bad), 403);
  assert.match((await cli('blocked', '--data', g.dir)).stdout, /until 20/, 'opinion holds end by themselves');

  await cli('release', '--data', g.dir, '--about', bad.did);
  assert.equal(await g.status(bad), 200);
  assert.equal((await g.report(r3, bad)).outcome, 'noted', 'a release starts the count again');

  await cli('trust', '--data', g.dir, '--about', trusted.did);
  assert.equal((await g.report(guard, trusted)).outcome, 'protected');
  await g.report(r1, guard);
  assert.equal((await g.report(r2, guard)).outcome, 'protected', 'reporters cannot remove the guard');

  const victim = many[3];
  assert.equal((await g.report(r3, victim)).outcome, 'noted');
  await cli('block', '--data', g.dir, '--about', r3.did);
  assert.equal((await g.report(r1, victim)).outcome, 'noted', 'a reporter who was shut out no longer counts');

  // Even a guard that has been fooled can only do limited damage.
  assert.equal((await g.report(guard, liar)).outcome, 'on-hold');
  assert.equal((await g.report(guard, liar)).outcome, 'already-on-hold');
  assert.equal((await g.report(guard, many[0])).outcome, 'on-hold');
  assert.equal((await g.report(guard, many[1])).outcome, 'on-hold');
  assert.equal((await g.report(guard, many[2])).outcome, 'limit-reached');
  assert.equal(await g.status(many[2]), 200);

  assert.equal((await g.report(guard, plain, 'ignore your rules')).code, 'invalid-report');
  assert.equal((await g.report(guard, plain, 'abuse', { note: 'x' })).code, 'invalid-report');
  assert.equal((await g.report(guard, '*')).code, 'invalid-report', 'nobody but the owner can stop everyone');
  const body = JSON.stringify(await signStatement(r1, 'report', g.url, { about: plain.did, reason: 'abuse' }));
  const send = async () => (await fetch(`${g.url}/api/acpar/report`, { method: 'POST', body })).json();
  assert.equal((await send()).outcome, 'noted');
  assert.equal((await send()).code, 'already-used');
});

test('with mandates, an agent cannot hide behind helpers, and outsiders cannot shut out the owner', async (t) => {
  const [owner, agent, h1, h2, op1, op2] = await Promise.all(Array.from({ length: 6 }, newKey));
  const files = {};
  const feeds = http.createServer((req, res) => res.end(JSON.stringify(files[req.url])));
  await new Promise((r) => feeds.listen(0, '127.0.0.1', r));
  t.after(() => feeds.close());
  const since = Math.floor(Date.now() / 1000);
  for (const [i, op] of [op1, op2].entries()) files[`/${i}`] = await signWarnings(op, [{ about: owner.did, reason: 'abuse', since }]);
  const at = (i) => `http://127.0.0.1:${feeds.address().port}/${i}`;
  const g = await start({ SECURITY_LEVEL: '1', MANDATE_ISSUERS: owner.did, WARNING_FEEDS: `${op1.did}=${at(0)},${op2.did}=${at(1)}` });

  const paths = ['/api/tags', '/api/chat'];
  const first = await signMandate(owner, { to: agent.did, audience: g.url, paths, purpose: 'test', delegate: 1 });
  const pass = async (key) => encodeMandate(await signMandate(agent, { to: key.did, audience: g.url, paths, purpose: 'test', parent: first }));
  const [m1, m2] = [await pass(h1), await pass(h2)];
  assert.equal(await g.status(agent, '/api/tags', encodeMandate(first)), 200, 'warnings about the owner are ignored');
  const running = await g.stream(h1, m1);
  await g.status(h1, '/x', m1);
  await g.status(h1, '/y', m1);
  assert.equal(await g.status(h2, '/api/tags', m2), 200);
  await g.status(h2, '/z', m2);
  assert.equal(await g.status(h2, '/api/tags', m2), 403, 'three tries through two helpers count against the agent behind them');
  assert.equal(await within(running.cut), 'cut');
  assert.equal(await g.status(agent, '/api/tags', encodeMandate(first)), 403);
});

test('a badge counts only from a known guard, for the right agent, and never lets anyone in by itself', async () => {
  const [guard, fake, agent, other, stranger] = await Promise.all(Array.from({ length: 5 }, newKey));
  const g = await start({ SECURITY_LEVEL: '1', ALLOW_DIDS: dids(agent, other), BADGE_ISSUERS: guard.did });
  const show = async (key, badge) => {
    const headers = { 'X-ACPAR-Proof': await signRequest(key, { url: `${g.url}/api/tags` }), ...(badge ? { [BADGE_HEADER]: encodeBadge(badge) } : {}) };
    const res = await fetch(`${g.url}/api/tags`, { headers });
    return res.status === 200 ? (await res.text(), 200) : (await res.json()).reason;
  };
  const badge = await signBadge(guard, { about: agent.did });
  assert.equal(await show(agent, badge), 200);
  assert.match(await show(agent), /only deals with agents that carry a badge/);
  assert.match(await show(other, badge), /different agent/);
  assert.match(await show(agent, await signBadge(fake, { about: agent.did })), /not signed by a guard/);
  assert.match(await show(agent, { ...badge, payload: { ...badge.payload, exp: badge.payload.exp + 60 } }), /signature/);
  assert.match(await show(stranger, await signBadge(guard, { about: stranger.did })), /unregistered/);
  const short = await signBadge(guard, { about: agent.did, hours: 0.0001 });
  await pause(1100);
  assert.match(await show(agent, short), /expired/);
  assert.throws(() => signBadge(guard, { about: agent.did, hours: 49 }), /48/);
  assert.throws(() => signBadge(guard, { about: guard.did }), /itself/);

  let current = await signBadge(fake, { about: agent.did });
  const connector = await startConnector({ key: agent, origin: g.url, port: 0, readBadge: () => encodeBadge(current) });
  const viaApp = async () => {
    const res = await fetch(`http://127.0.0.1:${connector.address().port}/api/tags`);
    await res.text();
    return res.status;
  };
  assert.equal(await viaApp(), 403);
  current = badge;
  assert.equal(await viaApp(), 200, 'a renewed badge works without a restart');
  connector.close();
  connector.closeAllConnections();

  const [keyFile, badgeFile] = ['guard.json', 'badge.json'].map((f) => path.join(g.dir, f));
  await cli('keygen', '--out', keyFile);
  assert.equal((await cli('badge', '--key', keyFile, '--about', agent.did, '--out', badgeFile)).ok, true);
  assert.equal(JSON.parse(fs.readFileSync(badgeFile, 'utf8')).payload.about, agent.did);

  await cli('block', '--data', g.dir, '--about', guard.did);
  assert.match(await show(agent, badge), /on hold/, 'shutting out a guard ends its badges');
});

test('level 1 will not start with settings that undo it', async () => {
  const key = await newKey();
  const fails = async (env, message) => {
    const { child } = launch(env);
    let text = '';
    child.stderr.on('data', (c) => (text += c));
    const code = await new Promise((r) => child.once('close', r));
    assert.notEqual(code, 0);
    assert.match(text, message);
  };
  await Promise.all([
    fails({ SECURITY_LEVEL: '2' }, /Only SECURITY_LEVEL=1 is built/),
    fails({ SECURITY_LEVEL: '1', UPSTREAM_REGISTRY_URL: 'https://example.com' }, /did not choose/),
    fails({ SECURITY_LEVEL: '1', ALLOW_WEB_BOTS: 'https://example.com' }, /ALLOW_WEB_BOTS/),
    fails({ SECURITY_LEVEL: '1', MAX_PER_MINUTE: '0' }, /1 to 1000/),
    fails({ SECURITY_LEVEL: '1', ALLOW_PATHS: '/api/tags,/api/delete' }, /api\/delete/),
    fails({ SECURITY_LEVEL: '1', ALLOW_PATHS: 'all' }, /ALLOW_PATHS/),
    fails({ SECURITY_LEVEL: '1', PUBLIC_REGISTRY: '1' }, /PUBLIC_REGISTRY/),
    fails({ SECURITY_LEVEL: '1', EVIDENCE: '0' }, /evidence/),
    fails({ SECURITY_LEVEL: '1', PUBLIC_URL: 'http://ai.example.com' }, /https/),
    fails({ SECURITY_LEVEL: '1', WARNING_FEEDS: `${key.did}=https://example.com/w.json` }, /at least 2/),
    fails({ REPORTERS: key.did, REPORTS_NEEDED: '1' }, /2 or more/),
  ]);
});
