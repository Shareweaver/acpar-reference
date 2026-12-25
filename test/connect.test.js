import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { startConnector } from '../acpar/connect.js';
import { generateKeyFile, loadKeyFile } from '../acpar/core.js';

const PORT = 18799;

function get(port, { path: p = '/api/chat', method = 'POST', headers = {}, body = '{}' } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, path: p, method, headers }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push({ at: Date.now(), text: String(c) }));
      res.on('end', () => resolve({ status: res.statusCode, chunks, text: chunks.map((c) => c.text).join('') }));
    });
    req.on('error', reject);
    req.end(method === 'GET' ? undefined : body);
  });
}

test('an ordinary app reaches a protected server through the connector', async (t) => {
  const seen = [];
  let stopped = 0;
  const model = http.createServer((req, res) => {
    seen.push(req.url);
    req.resume();
    res.on('close', () => !res.writableEnded && stopped++);
    res.writeHead(200, { 'Content-Type': 'application/x-ndjson' });
    res.write('one\n');
    if (req.url !== '/api/generate') setTimeout(() => res.end('two\n'), 300);
  });
  await new Promise((r) => model.listen(0, '127.0.0.1', r));

  const key = await loadKeyFile(await generateKeyFile());
  const stranger = await loadKeyFile(await generateKeyFile());
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-connect-'));
  const gate = spawn(process.execPath, ['sentry-node/server.js'], {
    env: {
      ...process.env,
      PORT,
      DATA_DIR: dir,
      PROTECT_URL: `http://127.0.0.1:${model.address().port}`,
      ALLOW_DIDS: key.did,
      ALLOW_PATHS: '/api/chat,/api/generate,/api/tags',
    },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  await new Promise((r) => gate.stdout.once('data', r));
  const origin = `http://127.0.0.1:${PORT}`;
  const good = await startConnector({ key, origin, port: 0 });
  const docker = await startConnector({ key, origin, port: 0, dockerApps: true });
  const bad = await startConnector({ key: stranger, origin, port: 0 });
  t.after(() => {
    gate.kill();
    for (const s of [model, good, bad, docker]) {
      s.close();
      s.closeAllConnections();
    }
  });
  const port = good.address().port;
  await new Promise((r) => setTimeout(r, 1100));

  const answer = await get(port);
  assert.equal(answer.status, 200, answer.text);
  assert.equal(answer.text, 'one\ntwo\n');
  assert.ok(answer.chunks.at(-1).at - answer.chunks[0].at > 150, 'words arrive as they are produced');
  assert.equal((await get(port, { path: '/api/tags', method: 'GET' })).status, 200);

  const fromDocker = (p, more) => get(p, { path: '/api/tags', method: 'GET', headers: { Host: `host.docker.internal:${p}`, ...more } });
  assert.equal((await fromDocker(docker.address().port)).status, 200, 'apps inside Docker Desktop, if you allow them');

  const before = seen.length;
  assert.equal((await get(bad.address().port)).status, 403, 'a key that is not permitted is refused');
  for (const p of ['/api/delete', '/api/pull', '/api/chat/../delete', '/api//chat', '/api/ch%61t', '//evil.example/api/chat']) {
    assert.ok([400, 403].includes((await get(port, { path: p })).status), p);
  }
  assert.equal((await get(port, { headers: { Origin: 'https://evil.example' } })).status, 403);
  assert.equal((await get(port, { headers: { 'Sec-Fetch-Site': 'cross-site' } })).status, 403);
  assert.equal((await get(port, { headers: { Host: 'evil.example' } })).status, 403);
  assert.equal((await fromDocker(port)).status, 403, 'off by default');
  assert.equal((await fromDocker(docker.address().port, { 'User-Agent': 'Mozilla/5.0 (X11) Chrome/140' })).status, 403, 'never a browser');
  assert.equal(seen.length, before, 'none of those reached the model');

  await new Promise((resolve) => {
    const req = http.request({ host: '127.0.0.1', port, path: '/api/generate', method: 'POST' }, (res) => {
      res.once('data', () => {
        req.destroy();
        resolve();
      });
    });
    req.on('error', () => {});
    req.end('{}');
  });
  await new Promise((r) => setTimeout(r, 400));
  assert.equal(stopped, 1, 'the model stops when the app goes away');
});
