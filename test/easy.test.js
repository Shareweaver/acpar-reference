import assert from 'node:assert/strict';
import { execFile, spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const [GATE, APP] = [18811, 18812];
const home = fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-easy-'));
// A HOST like this in someone's terminal must not open the gate to the network.
const env = { ...process.env, ACPAR_HOME: home, HOST: '0.0.0.0', PORT: '1' };

const acpar = (...args) =>
  new Promise((resolve) => {
    execFile(process.execPath, ['acpar/easy.js', ...args], { env }, (err, stdout, stderr) => resolve({ code: err ? err.code : 0, text: stdout + stderr }));
  });
const status = async (headers = {}) => {
  const res = await fetch(`http://127.0.0.1:${APP}/v1/models`, { headers });
  await res.text();
  return res.status;
};

test('the easy commands set up, run, check and change a gate', async (t) => {
  const ai = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end('{"object":"list","data":[{"id":"tiny"}]}');
  });
  await new Promise((r) => ai.listen(0, '127.0.0.1', r));
  t.after(() => {
    ai.close();
    ai.closeAllConnections();
  });
  const origin = `http://127.0.0.1:${ai.address().port}`;

  assert.match((await acpar('start')).text, /acpar setup/);
  assert.equal((await acpar('setup', '--address', 'http://ai.example.com')).code, 1, 'a public address needs https');
  assert.equal((await acpar('setup', '--ai', origin)).code, 0);
  const file = path.join(home, 'settings.json');
  const settings = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.equal(settings.gate.SECURITY_LEVEL, '1');
  fs.writeFileSync(file, JSON.stringify({ ...settings, gatePort: GATE, appPort: APP }));

  assert.equal((await acpar('setup')).code, 0);
  const again = JSON.parse(fs.readFileSync(file, 'utf8'));
  assert.deepEqual([again.agents, again.ai, again.gatePort], [settings.agents, origin, GATE], 'repeating setup keeps everything');
  if (process.platform !== 'win32') assert.equal(fs.statSync(path.join(home, 'keys', 'this-computer.json')).mode & 0o077, 0);

  assert.match((await acpar('add', 'helper')).text, /did:acpar:/);
  assert.equal((await acpar('add', 'helper')).code, 1);
  assert.equal((await acpar('add', '../escape')).code, 1);
  assert.equal((await acpar('remove', 'this-computer')).code, 1);
  assert.match((await acpar('check')).text, /Is "acpar start" running/);

  // The phone page, and the owner's own buttons on it.
  assert.equal((await acpar('phone')).code, 1);
  assert.equal((await acpar('phone', '--address', 'http://my-pc.example')).code, 1, 'phones need https');
  assert.equal((await acpar('phone', '--address', 'https://my-pc.example', '--ask', 'api/pull')).code, 1);
  assert.match((await acpar('phone', '--address', 'https://my-pc.example/x', '--ask', '/api/pull')).text, /First stop and start ACPAR[^]*https:\/\/my-pc\.example\/acpar\/owner[^]*([A-Z2-9]{4}-){2}/);
  assert.equal((await acpar('button', 'Say hi')).code, 1);
  assert.match((await acpar('button', 'Say hi', 'echo', '--help')).text, /echo --help/);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(home, 'data', 'phone-buttons.json'), 'utf8')), { 'Say hi': ['echo', '--help'] });
  assert.equal((await acpar('button', 'Say hi', 'off')).code, 0);
  assert.equal((await acpar('button', 'Say hi', 'off')).code, 1);

  const running = spawn(process.execPath, ['acpar/easy.js', 'start'], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  t.after(() => running.kill());
  let said = '';
  await new Promise((resolve, reject) => {
    running.stdout.on('data', (d) => (said += d).includes('Ctrl+C') && resolve());
    running.on('exit', () => reject(new Error('It stopped.')));
  });
  const elsewhere = Object.values(os.networkInterfaces()).flat().find((i) => !i.internal && i.family === 'IPv4');
  if (elsewhere) await assert.rejects(fetch(`http://${elsewhere.address}:${GATE}/`), 'the gate listens on this computer only');

  const checked = await acpar('check');
  assert.equal(checked.code, 0, checked.text);
  assert.match(checked.text, /stranger was refused[\s\S]*Models: tiny/);
  assert.match((await acpar('start')).text, /in use/);
  assert.equal(await status(), 200);
  assert.equal(await status({ Origin: 'https://evil.example' }), 403);

  for (const p of ['api/pull', 'api/copy', 'favicon.ico', 'api/delete']) assert.equal((await fetch(`http://127.0.0.1:${APP}/${p}`)).status, 403);
  assert.equal(await status(), 200, 'an app that asks for closed things does not lock you out');
  await acpar('block', '--about', 'all');
  await new Promise((r) => setTimeout(r, 1500));
  assert.match((await acpar('check')).text, /acpar release --about all/);
  await acpar('release', '--about', 'all');
  await new Promise((r) => setTimeout(r, 1500));

  const ask = () => acpar('request', '--key', path.join(home, 'keys', 'helper.json'), '--url', `http://127.0.0.1:${GATE}/v1/models`);
  assert.equal((await ask()).code, 0);
  const copy = path.join(home, 'copy.json');
  fs.copyFileSync(path.join(home, 'keys', 'helper.json'), copy);
  assert.equal((await acpar('remove', 'helper')).code, 0);
  await new Promise((r) => setTimeout(r, 1500));
  assert.match((await acpar('request', '--key', copy, '--url', `http://127.0.0.1:${GATE}/v1/models`)).text, /on hold/, 'removing works without a restart');
  assert.equal((await acpar('add', 'helper')).code, 0, 'the name can be used again');
});

test('a neighbor who can reach the AI server directly is reported', async (t) => {
  const elsewhere = Object.values(os.networkInterfaces()).flat().find((i) => !i.internal && i.family === 'IPv4');
  if (!elsewhere) return t.skip('This computer has no network address.');
  const ai = http.createServer((req, res) => {
    res.statusCode = 401; // It wants a password, but it is still open.
    res.end();
  });
  await new Promise((r) => ai.listen(0, '0.0.0.0', r));
  const gate = http.createServer((req, res) => {
    res.statusCode = 403;
    res.end('{"decision":"BLOCK"}');
  });
  await new Promise((r) => gate.listen(0, '127.0.0.1', r));
  t.after(() => [ai, gate].forEach((s) => (s.close(), s.closeAllConnections())));
  const file = path.join(home, 'settings.json');
  const s = JSON.parse(fs.readFileSync(file, 'utf8'));
  fs.writeFileSync(file, JSON.stringify({ ...s, ai: `http://127.0.0.1:${ai.address().port}`, gatePort: gate.address().port }));
  const { code, text } = await acpar('check');
  assert.equal(code, 1);
  assert.match(text, /BAD {2}Others on your network can go around the lock/);

  fs.writeFileSync(file, JSON.stringify({ ...s, ai: 'http://192.0.2.1:11434', gatePort: gate.address().port }));
  assert.match((await acpar('check')).text, /\?.*on another computer/, 'no OK for what it cannot see');
});

test('httpx signs requests that a gate accepts', async (t) => {
  const python = process.platform === 'win32' ? 'python' : 'python3';
  if (spawnSync(python, ['-c', 'import cryptography, httpx']).status !== 0) return t.skip('Needs: pip install cryptography httpx');
  const code = `
import sys, httpx
sys.path.insert(0, "acpar")
import acpar
file = sys.argv[1]
gate = acpar.Gate("https://ai.example.com", {acpar.load_key(file)[0]}, acpar.MemoryNonces(started_at=0))
def server(request):
    gate.check(request.headers["X-ACPAR-Proof"], request.method, request.url.raw_path.decode(), request.read())
    return httpx.Response(200)
client = httpx.Client(auth=acpar.httpx_auth(file), transport=httpx.MockTransport(server))
print(client.post("https://ai.example.com/v1/chat/completions?a=b%20c", json={"text": "é"}).status_code, client.get("https://ai.example.com/v1/models").status_code)`;
  const run = spawnSync(python, ['-B', '-c', code, path.join(home, 'keys', 'this-computer.json')], { encoding: 'utf8' });
  assert.equal(run.stdout.trim(), '200 200', run.stderr);
});
