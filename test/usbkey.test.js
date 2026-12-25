import assert from 'node:assert/strict';
import { execFile, execFileSync, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startConnector } from '../acpar/connect.js';
import { memoryNonceStore, PROOF_HEADER, signStatement, verifySignature } from '../acpar/core.js';
import { createGate } from '../acpar/gate.js';
import { listAgentKeys, openKeyFile, usbKeyFile } from '../acpar/usbkey.js';
import { signWebBotAuth } from '../acpar/webbotauth.js';

const uint32 = (n) => Buffer.from([n >>> 24, n >>> 16, n >>> 8, n]);
const string = (bytes) => Buffer.concat([uint32(bytes.length), Buffer.from(bytes)]);
const publicBytes = (pair) => pair.publicKey.export({ type: 'spki', format: 'der' }).subarray(-32);

function tempDir(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-usb-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

/** A pretend USB key behind a pretend SSH agent. `state` changes how it behaves. */
async function pretendUsbKey(t) {
  const pair = crypto.generateKeyPairSync('ed25519');
  const blob = Buffer.concat([string('ssh-ed25519'), string(publicBytes(pair))]);
  const state = { mode: 'ok', signed: 0 };
  const answers = {
    11: () => Buffer.concat([Buffer.from([12]), uint32(2), string('ssh-rsa something else'), string('old'), string(blob), string('cardno:1 \u001b[31m')]),
    13: (message) => {
      if (state.mode === 'unplugged') return Buffer.from([5]);
      assert.ok(message.subarray(1, 5 + blob.length).equals(string(blob)));
      const size = message.readUInt32BE(5 + blob.length);
      const data = message.subarray(9 + blob.length, 9 + blob.length + size);
      state.signed++;
      const sig = crypto.sign(null, state.mode === 'wrong' ? Buffer.from('something else') : data, pair.privateKey);
      return Buffer.concat([Buffer.from([14]), string(Buffer.concat([string('ssh-ed25519'), string(sig)]))]);
    },
  };
  const server = net.createServer((socket) => {
    let got = Buffer.alloc(0);
    socket.on('error', () => {});
    socket.on('data', (chunk) => {
      got = Buffer.concat([got, chunk]);
      if (got.length < 4 || got.length < 4 + got.readUInt32BE()) return;
      if (state.mode === 'silent') return socket.end();
      if (state.mode === 'huge') return socket.write(uint32(0xffffffff));
      if (state.mode === 'short') return socket.write(string(Buffer.concat([Buffer.from([got[4] + 1]), uint32(1000)])));
      const answer = string(answers[got[4]](got.subarray(4)));
      // In two pieces, as a real one may arrive.
      socket.write(answer.subarray(0, 7));
      setTimeout(() => socket.write(answer.subarray(7)), state.delay ?? 5);
    });
  });
  const name = `acpar-${crypto.randomUUID()}`;
  const agent = process.platform === 'win32' ? `\\\\.\\pipe\\${name}` : path.join(tempDir(t), 'agent.sock');
  await new Promise((r) => server.listen(agent, r));
  t.after(() => server.close());
  return { agent, state, did: `did:acpar:${publicBytes(pair).toString('hex')}` };
}

const cli = (...args) =>
  new Promise((resolve) =>
    execFile(process.execPath, ['acpar/cli.js', ...args], (err, stdout, stderr) => resolve({ code: err?.code ?? 0, stdout, stderr }))
  );

test('a key on a USB key signs everything an ordinary key file does', async (t) => {
  const { agent, did } = await pretendUsbKey(t);
  assert.deepEqual(await listAgentKeys(agent), [{ did, comment: 'cardno:1 ?[31m' }], 'other kinds of key are left out');

  const key = await openKeyFile(usbKeyFile(did, agent));
  const statement = await signStatement(key, 'report', 'https://ai.example.com', { about: did, reason: 'other' });
  assert.ok(await verifySignature(key.publicKey, statement));

  const url = 'https://ai.example.com/api/chat';
  const request = { url, method: 'POST', body: '{}' };
  const headers = await signWebBotAuth(key, { ...request, signatureAgent: 'https://me.example' });
  const gate = createGate({ audience: 'https://ai.example.com', allow: [did], claimNonce: memoryNonceStore({ startedAt: 0 }) });
  assert.deepEqual(await gate(new Request(url, { ...request, headers })), { ok: true, decision: 'ALLOW', did });
});

test('the connector works with a USB key, and stops when it is unplugged', async (t) => {
  const { agent, did, state } = await pretendUsbKey(t);
  const seen = [];
  let check;
  const gate = http.createServer(async (req, res) => {
    const body = Buffer.concat(await req.toArray());
    const url = `http://${req.headers.host}${req.url}`;
    const { ok } = await check(new Request(url, { method: req.method, headers: { [PROOF_HEADER]: req.headers[PROOF_HEADER.toLowerCase()] }, body }));
    seen.push(ok);
    res.writeHead(ok ? 200 : 403).end();
  });
  await new Promise((r) => gate.listen(0, '127.0.0.1', r));
  const origin = `http://127.0.0.1:${gate.address().port}`;
  check = createGate({ audience: origin, allow: [did], claimNonce: memoryNonceStore({ startedAt: 0 }) });
  const connector = await startConnector({ key: await openKeyFile(usbKeyFile(did, agent)), origin, port: 0 });
  t.after(() => {
    for (const s of [gate, connector]) {
      s.close();
      s.closeAllConnections();
    }
  });
  const post = () =>
    new Promise((resolve, reject) => {
      const req = http.request({ host: '127.0.0.1', port: connector.address().port, path: '/api/chat', method: 'POST' }, (res) => {
        res.resume();
        res.on('end', () => resolve(res.statusCode));
      });
      req.on('error', reject);
      req.end('{}');
    });
  assert.equal(await post(), 200);
  assert.deepEqual(await Promise.all([post(), post(), post()]), [200, 200, 200], 'several at once');
  assert.deepEqual(seen, [true, true, true, true]);

  const before = seen.length;
  for (const mode of ['unplugged', 'wrong', 'silent', 'huge', 'short']) {
    state.mode = mode;
    assert.equal(await post(), 500, mode);
  }
  assert.equal(seen.length, before, 'nothing was sent without a good signature');
  state.mode = 'ok';
  assert.equal(await post(), 200, 'plugged back in');

  const sent = seen.length;
  const signed = state.signed;
  state.delay = 500;
  await new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port: connector.address().port, path: '/api/chat', method: 'POST' });
    req.on('error', resolve);
    req.end('{}');
    setTimeout(() => req.destroy(new Error('gave up')), 150);
  });
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(state.signed, signed + 1, 'the touch came late');
  assert.equal(seen.length, sent, 'an app that gave up does not get its request sent');
});

test('usb-key saves a file without a secret, and only for a key that signs', async (t) => {
  const { agent, did, state } = await pretendUsbKey(t);
  const out = path.join(tempDir(t), 'agent-key.json');
  const list = await cli('usb-key', '--agent', agent);
  assert.equal(list.code, 0, list.stderr);
  assert.ok(list.stdout.includes(did));

  const other = `did:acpar:${'0'.repeat(64)}`;
  assert.equal((await cli('usb-key', '--agent', agent, '--about', other, '--out', out)).code, 1);
  const asked = state.signed;
  assert.equal((await cli('usb-key', '--agent', agent, '--about', did)).code, 1, 'needs --out');
  assert.equal(state.signed, asked, 'and says so before asking for a touch');
  state.mode = 'unplugged';
  const unplugged = await cli('usb-key', '--agent', agent, '--about', did, '--out', out);
  assert.match(unplugged.stderr, /plugged in/);
  assert.ok(!fs.existsSync(out));

  state.mode = 'ok';
  const saved = await cli('usb-key', '--agent', agent, '--about', did, '--out', out);
  assert.equal(saved.code, 0, saved.stderr);
  const file = JSON.parse(fs.readFileSync(out, 'utf8'));
  assert.deepEqual(Object.keys(file).sort(), ['agent', 'did', 'format', 'note']);
  const before = state.signed;
  assert.equal((await cli('usb-key', '--agent', agent, '--about', did, '--out', out)).code, 1, 'never overwrites a file');
  assert.equal(state.signed, before);

  const badge = path.join(path.dirname(out), 'badge.json');
  const made = await cli('badge', '--key', out, '--about', other, '--out', badge);
  assert.equal(made.code, 0, made.stderr);
});

test('a key file can only point to an agent on this computer', async (t) => {
  const { did } = await pretendUsbKey(t);
  for (const agent of [39111, '39111', { host: '127.0.0.1', port: 39111 }, 'agent.sock', ['/tmp/x']]) {
    await assert.rejects(openKeyFile({ ...usbKeyFile(did), agent }), /must be a/);
  }
});

let hasSshAgent = process.platform !== 'win32';
try {
  execFileSync('ssh-keygen', ['-?'], { stdio: 'ignore' });
} catch (err) {
  if (err.code === 'ENOENT') hasSshAgent = false;
}

test('it works with the real OpenSSH agent', { skip: !hasSshAgent && 'OpenSSH is not installed' }, async (t) => {
  const dir = tempDir(t);
  const agent = path.join(dir, 'agent.sock');
  const program = spawn('ssh-agent', ['-D', '-a', agent], { stdio: 'ignore' });
  t.after(() => program.kill());
  for (let i = 0; i < 100 && !fs.existsSync(agent); i++) await new Promise((r) => setTimeout(r, 50));
  const file = path.join(dir, 'key');
  execFileSync('ssh-keygen', ['-q', '-t', 'ed25519', '-N', '', '-C', 'test', '-f', file]);
  execFileSync('ssh-add', ['-q', file], { env: { ...process.env, SSH_AUTH_SOCK: agent }, stdio: 'ignore' });
  const [{ did, comment }] = await listAgentKeys(agent);
  assert.equal(comment, 'test');
  const key = await openKeyFile(usbKeyFile(did, agent));
  assert.ok(await verifySignature(key.publicKey, await signStatement(key, 'revoke', 'https://ai.example.com')));
});
