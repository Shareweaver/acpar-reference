import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { canonicalize, generateKeyFile, loadKeyFile, PROOF_HEADER, sha256Hex, signPayload, signRequest, signStatement } from '../acpar/core.js';
import { checkEntry, checkEvidence, checkSharedEntry, shareEntry } from '../acpar/evidence.js';
import { checkMandate, encodeMandate, MANDATE_HEADER, mandateId, signMandate } from '../acpar/mandates.js';

const audience = 'https://ai.example.com';
const newKey = async () => loadKeyFile(await generateKeyFile());
const [owner, agent, helper, stranger] = await Promise.all([newKey(), newKey(), newKey(), newKey()]);
const now = Math.floor(Date.now() / 1000);

const check = async (chain, { did = agent.did, path: p = '/api/chat', aud = audience, ...rules } = {}) => {
  const header = encodeMandate(chain);
  return checkMandate(header, { did, aud, path: p, mandate: await sha256Hex(header) }, { issuers: [owner.did], ...rules });
};
const base = { to: agent.did, audience, paths: ['/api/chat', '/api/tags'], purpose: 'test', delegate: 1 };

test('a mandate limits who, where, what and how long', async () => {
  const chain = await signMandate(owner, base);
  assert.equal((await check(chain, { path: '/api/chat?x=1' })).length, 1);
  await assert.rejects(check(chain, { did: stranger.did }), /different agent/);
  await assert.rejects(check(chain, { path: '/api/delete' }), /does not cover/);
  await assert.rejects(check(chain, { aud: 'https://other.example' }), /different server/);
  await assert.rejects(check(chain, { now: now + 86_400 + 60 }), /expired/);
  await assert.rejects(check(chain, { isCancelled: () => true }), /cancelled/);
  await assert.rejects(check(await signMandate(stranger, base)), /not issued by anyone/);
  const forged = structuredClone(chain);
  forged[0].payload.paths.push('/api/delete');
  await assert.rejects(check(forged, { path: '/api/delete' }), /signature/);
  const header = encodeMandate(chain);
  await assert.rejects(checkMandate(header, { did: agent.did, aud: audience, path: '/api/chat' }, { issuers: [owner.did] }), /did not sign/);
  await assert.rejects(signMandate(owner, { ...base, seconds: 8 * 86_400 }), /7 days/);
  await assert.rejects(signMandate(owner, { ...base, paths: ['/api/../x'] }), /plain paths/);
});

test('a passed-on mandate can only shrink', async () => {
  const parent = await signMandate(owner, base);
  const pass = (key, change) => signMandate(key, { to: helper.did, audience, paths: ['/api/tags'], purpose: 'help', parent, ...change });
  const chain = await pass(agent);
  assert.equal((await check(chain, { did: helper.did, path: '/api/tags' })).length, 2);
  await assert.rejects(check(chain, { did: helper.did, path: '/api/chat' }), /does not cover/);
  await assert.rejects(check(chain.slice(1), { did: helper.did, path: '/api/tags' }), /not issued by anyone/);
  await assert.rejects(pass(agent, { paths: ['/api/delete'] }), /allow more/);
  await assert.rejects(pass(agent, { delegate: 1 }), /that far/);
  await assert.rejects(pass(stranger), /did not hold it/);
  // signMandate shortens the time itself, so build one that does not.
  const long = await signPayload(agent, { ...chain[1].payload, exp: parent[0].payload.exp + 1 });
  await assert.rejects(check([parent[0], long], { did: helper.did, path: '/api/tags' }), /last longer/);
  const ids = [await mandateId(parent[0])];
  await assert.rejects(check(chain, { did: helper.did, path: '/api/tags', isCancelled: (id) => ids.includes(id) }), /cancelled/);
});

test('the gate enforces mandates, keeps evidence and stamps it', async (t) => {
  const PORT = 18797;
  const origin = `http://127.0.0.1:${PORT}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-evidence-'));
  const record = path.join(dir, 'evidence');
  let calls = 0;
  const stamped = [];
  const model = http.createServer((req, res) => {
    calls++;
    req.resume();
    res.end('answer');
  });
  const calendar = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c)).on('end', () => {
      stamped.push(Buffer.concat(chunks));
      res.end(Buffer.from('promise'));
    });
  });
  for (const s of [model, calendar]) await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const start = async (env = {}) => {
    const child = spawn(process.execPath, ['sentry-node/server.js'], {
      env: {
        ...process.env, PORT, DATA_DIR: dir, PROTECT_URL: `http://127.0.0.1:${model.address().port}`, MANDATE_ISSUERS: owner.did,
        EVIDENCE: '1', BITCOIN_STAMP_HOURS: '0.0001', OTS_CALENDARS: `http://127.0.0.1:${calendar.address().port}/digest`, ...env,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stderr.setEncoding('utf8').on('data', (s) => (child.errors = (child.errors || '') + s));
    const ended = new Promise((r) => child.once('exit', r));
    child.stop = () => (child.kill(), ended);
    child.ended = ended;
    child.started = await Promise.race([new Promise((r) => child.stdout.once('data', () => r(true))), ended.then(() => false)]);
    return child;
  };
  let gate = await start();
  t.after(async () => {
    await gate.stop();
    for (const s of [model, calendar]) {
      s.close();
      s.closeAllConnections();
    }
  });
  await new Promise((r) => setTimeout(r, 1100));

  const send = async (key, chain, p = '/api/chat') => {
    const mandate = chain && encodeMandate(chain);
    const body = '{"prompt":"private words"}';
    const res = await fetch(origin + p, {
      method: 'POST',
      body,
      headers: { [PROOF_HEADER]: await signRequest(key, { url: origin + p, method: 'POST', body, mandate }), ...(mandate ? { [MANDATE_HEADER]: mandate } : {}) },
    });
    return { status: res.status, text: await res.text() };
  };
  const chain = await signMandate(owner, { ...base, audience: origin });
  const passed = await signMandate(agent, { to: helper.did, audience: origin, paths: ['/api/tags'], purpose: 'help', parent: chain });
  assert.equal((await send(agent, chain)).text, 'answer');
  assert.equal((await send(helper, passed, '/api/tags')).status, 200);
  assert.match((await send(agent, null)).text, /needs a signed mandate/);
  assert.match((await send(helper, chain)).text, /different agent/);
  assert.match((await send(helper, passed)).text, /does not cover/);
  // Even the owner of the gate's registration token gets an agent nowhere without a mandate.
  const token = fs.readFileSync(path.join(dir, 'registration-token'), 'utf8');
  const profile = { name: 'n', operator: 'o', model: 'm', weights: `sha256:${'0'.repeat(64)}`, scope: [] };
  const post = async (type, key, fields) =>
    (await fetch(`${origin}/api/acpar/${type}`, {
      method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(await signStatement(key, type, origin, fields)),
    })).status;
  assert.equal(await post('register', agent, profile), 200);
  assert.match((await send(agent, null)).text, /needs a signed mandate/);
  // Cancelling and revoking both work at once, and reach everything passed on.
  fs.writeFileSync(path.join(dir, 'cancelled-mandates.txt'), `${await mandateId(chain[0])}\n`);
  assert.match((await send(helper, passed, '/api/tags')).text, /cancelled/);
  fs.writeFileSync(path.join(dir, 'cancelled-mandates.txt'), '');
  assert.equal((await send(helper, passed, '/api/tags')).status, 200);
  assert.equal(await post('revoke', agent), 200);
  assert.match((await send(helper, passed, '/api/tags')).text, /is revoked/);
  assert.equal(calls, 3);

  // Strangers cannot fill the disk.
  await Promise.all(Array.from({ length: 200 }, () => fetch(`${origin}/api/chat`)));
  await new Promise((r) => setTimeout(r, 1200));
  await gate.stop();

  const log = path.join(record, 'log.jsonl');
  const lines = fs.readFileSync(log, 'utf8').trim().split('\n');
  const entries = lines.map((l) => JSON.parse(l));
  assert.ok(lines.length < 200, `${lines.length} entries`);
  // The count may be split over several entries. With the 6 refusals above, all 206 are accounted for.
  const notKept = entries.reduce((sum, e) => sum + (e.type === 'refusals-not-kept' ? e.count : 0), 0);
  assert.ok(notKept > 0);
  assert.equal(entries.filter((e) => e.decision === 'BLOCK').length + notKept, 206);
  assert.ok(!lines.join().includes('private words'), 'only the hash of a request body is kept');
  const result = entries.find((e) => e.type === 'result');
  assert.deepEqual([result.for, result.status, result.body, result.complete], [1, 200, await sha256Hex('answer'), true]);

  // What left the building is one hash of the signed head, and nothing else.
  const names = fs.readdirSync(record).filter((f) => f.endsWith('.json')).sort();
  const heads = names.map((f) => JSON.parse(fs.readFileSync(path.join(record, f), 'utf8')));
  assert.equal(stamped.at(-1).toString('hex'), await sha256Hex(fs.readFileSync(path.join(record, names.at(-1)), 'utf8')));
  assert.ok(stamped.every((s) => s.length === 32));
  const logKey = heads[0].payload.log;
  assert.equal((await checkEvidence(lines, heads, logKey)).signed, 3);

  const shared = await shareEntry(lines, 1, heads.at(-1));
  assert.equal((await checkSharedEntry(shared, logKey)).signed, true);
  await assert.rejects(checkSharedEntry({ ...shared, leaf: lines[1] }, logKey), /not in that record/);
  const cli = (...args) =>
    new Promise((r) => execFile(process.execPath, ['acpar/cli.js', 'evidence', ...args], (err, out, bad) => r(out + bad)));
  const one = path.join(dir, 'entry.json');
  assert.match(await cli('--data', record, '--entry', '1', '--out', one), /3 confirmed by the agent/);
  assert.match(await cli('--check', one, '--log-key', logKey), /own signature confirms/);

  // Changing, dropping or inventing an entry is caught, both by the checker and at the next start.
  const changed = [canonicalize({ ...entries[0], path: '/api/other' }), ...lines.slice(1)];
  await assert.rejects(checkEvidence(changed, heads, logKey), /does not match what the agent signed/);
  await assert.rejects(checkEvidence([lines[0], ...lines.slice(2)], heads, logKey), /CHANGED|CUT/);
  await assert.rejects(checkEvidence(lines.slice(0, 3), heads, logKey), /CHANGED|CUT/);
  fs.writeFileSync(log, `${[...lines.slice(0, 1), ...lines.slice(2)].join('\n')}\n`);
  const broken = await start();
  assert.equal(broken.started, false);
  assert.match(broken.errors, /evidence record/);
  fs.writeFileSync(log, `${lines.join('\n')}\n`);

  // If evidence cannot be written, the request is refused.
  gate = await start({ MANDATE_ISSUERS: '', ALLOW_DIDS: stranger.did, BITCOIN_STAMP_HOURS: '' });
  assert.equal(gate.started, true, gate.errors);
  await new Promise((r) => setTimeout(r, 1100));
  assert.equal((await send(stranger, null)).status, 200);
  await new Promise((r) => setTimeout(r, 100));
  fs.renameSync(log, `${log}.bak`);
  fs.mkdirSync(log);
  assert.equal((await send(stranger, null)).status, 500);
  assert.equal(calls, 4);
});

test('evidence made just before a mandate ran out is still valid', async () => {
  const chain = await signMandate(owner, { ...base, seconds: 1 });
  const mandate = encodeMandate(chain);
  const proof = await signRequest(agent, { url: `${audience}/api/chat`, mandate });
  const { iat } = chain[0].payload;
  const entry = (at) =>
    canonicalize({ type: 'decision', decision: 'ALLOW', signer: agent.did, aud: audience, method: 'GET', path: '/api/chat', body: '', proof, mandate, time: new Date(at * 1000).toISOString() });
  const withBody = async (at) => entry(at).replace('"body":""', `"body":"${await sha256Hex('')}"`);
  assert.equal((await checkEntry(await withBody(iat + 20))).signed, true);
  await assert.rejects(checkEntry(await withBody(iat + 120)), /expired/);
});
