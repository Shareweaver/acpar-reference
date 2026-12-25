import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-node-'));
const PORT = 18788;
const URL_ = `http://127.0.0.1:${PORT}`;
const keyFile = path.join(dir, 'agent-key.json');
// Asynchronous, because the stand-in model server runs in this process.
const cli = (...args) =>
  new Promise((resolve) => {
    execFile(process.execPath, ['acpar/cli.js', ...args], { timeout: 20_000 }, (err, stdout, stderr) =>
      resolve({ status: err ? err.code ?? 1 : 0, stdout, stderr })
    );
  });

function start(env) {
  const child = spawn(process.execPath, ['sentry-node/server.js'], {
    env: { ...process.env, PORT, DATA_DIR: path.join(dir, 'data'), ...env },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  return new Promise((resolve) => child.stdout.once('data', () => resolve(child)));
}

test('command line, gate and protected AI server work together', async (t) => {
  const seen = [];
  const model = http.createServer((req, res) => {
    let body = '';
    req.on('data', (c) => (body += c)).on('end', () => {
      seen.push({ url: req.url, body, headers: req.headers });
      res.setHeader('Content-Type', 'text/plain');
      res.write('part one, ');
      setTimeout(() => res.end('part two'), 20);
    });
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));
  const child = await start({ PROTECT_URL: `http://127.0.0.1:${model.address().port}` });
  t.after(() => {
    child.kill();
    model.close();
  });

  assert.equal((await cli('keygen', '--out', keyFile)).status, 0);
  assert.notEqual((await cli('keygen', '--out', keyFile)).status, 0, 'never overwrites a key');
  const weights = (await cli('weights', 'LICENSE')).stdout.trim();
  const register = ['register', '--key', keyFile, '--registry', URL_, '--name', 'n', '--operator', 'o', '--model', 'm', '--weights', weights];
  const ask = () => cli('request', '--key', keyFile, '--url', `${URL_}/api/generate?x=1`, '--data', '{"prompt":"hi"}');

  assert.match((await cli(...register)).stderr, /401/);
  assert.match((await ask()).stderr, /403/);
  assert.equal(seen.length, 0, 'nothing reaches the model before registration');

  const token = fs.readFileSync(path.join(dir, 'data', 'registration-token'), 'utf8');
  const done = await cli(...register, '--token', token);
  assert.equal(done.status, 0, done.stderr);
  await new Promise((r) => setTimeout(r, 1100)); // proofs dated in the second the node started are refused
  assert.equal((await ask()).stdout, 'part one, part two');
  assert.equal(seen[0].url, '/api/generate?x=1');
  assert.equal(seen[0].body, '{"prompt":"hi"}');
  assert.match(seen[0].headers['x-acpar-did'], /^did:acpar:/);
  assert.equal(seen[0].headers['x-acpar-proof'], undefined);
  assert.equal((await fetch(`${URL_}/api/tags`, { headers: { 'X-ACPAR-DID': 'did:acpar:fake' } })).status, 403);

  const state = path.join(dir, 'audit.json');
  assert.equal((await cli('audit', '--registry', URL_, '--token', token, '--state', state)).status, 0);
  assert.equal((await cli('revoke', '--key', keyFile, '--registry', URL_)).status, 0);
  assert.match((await ask()).stderr, /403/);
  assert.match((await cli('audit', '--registry', URL_, '--token', token, '--state', state)).stdout, /History is unchanged/);
  assert.equal(seen.length, 1);
});
