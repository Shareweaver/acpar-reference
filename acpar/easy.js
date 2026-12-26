#!/usr/bin/env node
/**
 * The `acpar` command that install.sh and install.ps1 set up. It runs the ordinary gate and connector
 * with safe settings, so nobody has to type them. Commands it does not know go to cli.js.
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { ownNetworkAddresses } from '../guard/look.js';
import { checkButton, readButtons, writeButtons } from '../sentry-node/commands.js';
import { newPhoneCode } from '../sentry-node/owner.js';
import { EVERYONE, holdIsActive, ownerDecides, readHolds } from '../sentry-node/immune.js';
import { startConnector } from './connect.js';
import { generateKeyFile, isDid, loadKeyFile, PROOF_HEADER, signRequest } from './core.js';
import { openKeyFile } from './usbkey.js';

const HELP = `Usage: acpar <command>

  setup   [--ai http://127.0.0.1:11434] [--address https://ai.example.com]
                             find the AI server on this computer and make a key. Safe to repeat
          [--docker on|off]  let apps inside Docker Desktop on this computer use the lock too
  start                      run the lock, until you press Ctrl+C
  check                      test it: is a stranger refused, and do your apps get through?
  add     <name> [--id did:acpar:...]
                             let in one more agent. Without --id, this makes a key for it
  remove  <name>             shut an agent out, at once
  list                       show who may use your AI
  color   [green|yellow|red] show your server's alert color, or change it. See SECURITY_LEVELS.md
  connect --url https://ai.example.com
                             use a protected AI server on another computer
  phone   --address https://my-pc.my-net.ts.net [--ask /api/pull,/api/delete]
                             get alerts on your phone, and say yes or no from there. See PHONE_ALERTS.md
  button  "Restart Ollama" systemctl --user restart ollama
                             put one command of yours on that page. Only you can add one, and only here
  button  "Restart Ollama" off
                             take it away
  phone   off                close that page again
  autostart on|off           start by itself with the computer (Linux only so far)

"acpar help all" shows the full command-line tool.
`;

const HOME = path.resolve(process.env.ACPAR_HOME || path.join(os.homedir(), '.acpar'));
const APP = fileURLToPath(new URL('..', import.meta.url));
const SETTINGS = path.join(HOME, 'settings.json');
const DATA = path.join(HOME, 'data');
const HOLDS = path.join(DATA, 'blocks.jsonl');
const OWN = 'this-computer';
const OWN_KEY = path.join(HOME, 'keys', `${OWN}.json`);
const UNIT = path.join(os.homedir(), '.config', 'systemd', 'user', 'acpar.service');
const KNOWN_SERVERS = [
  ['Ollama', 11434],
  ['LM Studio', 1234],
  ['vLLM', 8000],
  ['llama.cpp', 8080],
];

class Problem extends Error {}
const stop = (message) => {
  throw new Problem(message);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function readSettings() {
  if (!fs.existsSync(SETTINGS)) stop('Run "acpar setup" first.');
  let s;
  try {
    s = JSON.parse(fs.readFileSync(SETTINGS, 'utf8'));
  } catch {
    stop(`${SETTINGS} is damaged. Fix the text, or delete it and run "acpar setup".`);
  }
  for (const [name, did] of Object.entries(s.agents)) if (!isDid(did)) stop(`${SETTINGS} has an invalid identifier for "${name}".`);
  return s;
}

function writeSettings(s) {
  fs.writeFileSync(`${SETTINGS}.new`, `${JSON.stringify(s, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(`${SETTINGS}.new`, SETTINGS);
}

const gateAddress = (s) => s.address || `http://127.0.0.1:${s.gatePort}`;

async function makeKey(file) {
  const key = await generateKeyFile();
  fs.writeFileSync(file, `${JSON.stringify(key, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
  return key.did;
}

/** All of these answer the OpenAI way. Web pages and other programs on the same port do not. */
async function modelsAt(origin) {
  try {
    const res = await fetch(`${origin}/v1/models`, { signal: AbortSignal.timeout(3000), redirect: 'manual' });
    const { object, data } = await res.json();
    return res.ok && object === 'list' ? (data || []).map((m) => String(m.id)) : null;
  } catch {
    return null;
  }
}

async function findAi() {
  for (const [name, port] of KNOWN_SERVERS) {
    const origin = `http://127.0.0.1:${port}`;
    if (await modelsAt(origin)) return { name, origin };
  }
  return null;
}

async function setup(o) {
  if (o.docker && !['on', 'off'].includes(o.docker)) stop('Say --docker on or --docker off.');
  fs.mkdirSync(path.join(HOME, 'keys'), { recursive: true, mode: 0o700 });
  const old = fs.existsSync(SETTINGS) ? readSettings() : null;
  const s = old || { ai: '', address: '', gatePort: 8788, appPort: 11435, agents: {}, gate: { SECURITY_LEVEL: '1' } };
  if (o.address) {
    const url = new URL(o.address);
    if (url.protocol !== 'https:') stop('--address must start with https://, or others could read your traffic.');
    s.address = url.origin;
  }
  const found = o.ai ? { name: 'Your AI server', origin: new URL(o.ai).origin } : s.ai ? null : await findAi();
  if (found) s.ai = found.origin;
  if (!fs.existsSync(OWN_KEY)) s.agents[OWN] = await makeKey(OWN_KEY);
  else s.agents[OWN] ??= JSON.parse(fs.readFileSync(OWN_KEY, 'utf8')).did;
  if (o.docker) s.dockerApps = o.docker === 'on';
  writeSettings(s);
  // Ordinary apps look for things the lock keeps closed. Those are refused, but must not lock you out of your own AI.
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  if (!readHolds(HOLDS).some((e) => e.about === s.agents[OWN])) ownerDecides(HOLDS, 'trust', s.agents[OWN]);
  if (s.ai) console.log(`AI server:          ${s.ai}${found && !o.ai ? ` (${found.name})` : ''}`);
  else console.log('AI server:          none is running here. Start yours, then run "acpar setup" again.\n                    To use a protected server elsewhere: acpar connect --url https://...');
  console.log(`This computer's ID: ${s.agents[OWN]}\nSettings and keys:  ${HOME}`);
}

/** Only these settings reach the gate. A stray HOST or PORT in your terminal must not open it up. */
function gateEnvironment(s) {
  const kept = Object.fromEntries(['PATH', 'SystemRoot', 'TZ', 'NODE_EXTRA_CA_CERTS', 'HOME', 'USERPROFILE', 'XDG_RUNTIME_DIR'].filter((n) => process.env[n]).map((n) => [n, process.env[n]]));
  return {
    ...kept,
    ...s.gate,
    HOST: '127.0.0.1',
    PORT: String(s.gatePort),
    DATA_DIR: DATA,
    PROTECT_URL: s.ai,
    PUBLIC_URL: s.address,
    ...(s.phoneAddress ? { OWNER_URL: s.phoneAddress, AGENT_NAMES: Object.entries(s.agents).map(([name, did]) => `${name}=${did}`).join(',') } : {}),
    ALLOW_DIDS: Object.values(s.agents).join(','),
  };
}

const portIsFree = (port) =>
  new Promise((resolve) => {
    const probe = http.createServer();
    probe.once('error', () => resolve(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)));
  });

async function start() {
  const s = readSettings();
  if (!s.ai) stop('No AI server is set. Start yours, then run "acpar setup".');
  for (const port of [s.gatePort, s.appPort]) {
    if (!(await portIsFree(port))) stop(`Port ${port} is in use. Is ACPAR already running? If another program has it, change the port in ${SETTINGS}.`);
  }
  const key = await openKeyFile(JSON.parse(fs.readFileSync(OWN_KEY, 'utf8')));
  const gate = spawn(process.execPath, [path.join(APP, 'sentry-node', 'server.js')], { env: gateEnvironment(s), stdio: ['ignore', 'pipe', 'inherit'] });
  process.on('exit', () => gate.kill());
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => process.exit(0));
  gate.on('exit', () => {
    console.error('The lock stopped, so nothing gets through. The reason is above.');
    process.exit(1);
  });
  await new Promise((resolve) => gate.stdout.once('data', resolve)); // Its first line is the "started" event.
  gate.stdout.pipe(process.stdout);
  // The gate refuses anything signed in the second it started.
  await wait(1100);
  await startConnector({ key, origin: gateAddress(s), port: s.appPort, dockerApps: s.dockerApps === true });
  console.log(`ACPAR is running. Your AI is at ${s.ai}.

  Your own apps:  http://127.0.0.1:${s.appPort}      (Ollama apps)
                  http://127.0.0.1:${s.appPort}/v1   (OpenAI-style apps, any API key)
  Other agents:   ${gateAddress(s)}      (they must sign, and be on your list)

Test it from a second terminal with "acpar check". Press Ctrl+C to stop.`);
}

const accepts = (host, port) =>
  new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 2000 });
    const done = (open) => {
      socket.destroy();
      resolve(open);
    };
    socket.on('connect', () => done(true)).on('error', () => done(false)).on('timeout', () => done(false));
  });

async function ask(s, key) {
  const url = `${gateAddress(s)}/v1/models`;
  const res = await fetch(url, { headers: { [PROOF_HEADER]: await signRequest(key, { url, method: 'GET', body: '' }) }, redirect: 'manual', signal: AbortSignal.timeout(15_000) }).catch((err) =>
    stop(`Nothing answers at ${gateAddress(s)} (${err.cause?.code || err.name}). Is "acpar start" running${s.address ? ', and HTTPS in front of it' : ''}?`)
  );
  return { status: res.status, body: await res.json().catch(() => ({})) };
}

async function check() {
  const s = readSettings();
  let good = true;
  const say = (ok, text) => {
    good &&= ok;
    console.log(`${ok ? 'OK  ' : 'BAD '} ${text}`);
  };
  const stranger = await ask(s, await loadKeyFile(await generateKeyFile()));
  say(stranger.status === 403 && stranger.body.decision === 'BLOCK', stranger.status === 403 ? 'A stranger was refused.' : `A stranger got HTTP ${stranger.status} instead of being refused.`);
  const own = await ask(s, await openKeyFile(JSON.parse(fs.readFileSync(OWN_KEY, 'utf8'))));
  if (own.status === 200) {
    const models = (own.body.data || []).map((m) => m.id);
    say(true, `Your own key gets through. Models: ${models.join(', ') || 'none yet. Download one first'}`);
  } else if (isHeld(s.agents[OWN]) || isHeld(EVERYONE)) say(false, `Your own key is on hold. To let it back in: ${isHeld(EVERYONE) ? releaseCommand('all') : `acpar trust --about ${s.agents[OWN]}`}`);
  else say(false, `Your own key got HTTP ${own.status}: ${own.body.reason || own.body.error || 'no reason given'}`);
  const { hostname, port, protocol } = new URL(s.ai);
  if (!/^(localhost|127\.[\d.]+|\[::1\])$/.test(hostname)) {
    console.log(`?    Your AI server is on another computer (${hostname}). This cannot tell who else can reach it there.`);
  } else {
    // As a neighbor on your network would try it. Any open port counts, whatever it answers.
    const at = Number(port || (protocol === 'https:' ? 443 : 80));
    const open = (await Promise.all(ownNetworkAddresses().map(async (a) => (await accepts(a, at)) && a))).filter(Boolean);
    if (open.length) say(false, `Others on your network can go around the lock: port ${at} is open at ${open.join(' and ')}.\n     Make your AI server listen on 127.0.0.1 only. In Ollama, turn off "Expose Ollama to the network", or remove OLLAMA_HOST.`);
    else say(true, "Your AI server is closed on this computer's network addresses, so neighbors cannot go around the lock.");
  }
  if (!good) process.exitCode = 1;
}

function checkName(name) {
  if (!/^[a-z0-9][a-z0-9-]{0,39}$/.test(name || '')) stop('Give a short name, such as "acpar add my-laptop": small letters, digits and dashes.');
  return name;
}

const releaseCommand = (about) => `acpar release --about ${about}`;
const isHeld = (did) => holdIsActive(readHolds(HOLDS).filter((e) => e.about === did).at(-1));

async function add(o, name) {
  const s = readSettings();
  if (s.agents[checkName(name)]) stop(`"${name}" is already on the list.`);
  if (o.id && !isDid(o.id)) stop('--id must look like did:acpar: and 64 letters and digits.');
  const file = path.join(HOME, 'keys', `${name}.json`);
  if (!o.id && fs.existsSync(file)) stop(`${file} already exists. Pick another name, or add its ID with --id.`);
  s.agents[name] = o.id || (await makeKey(file));
  writeSettings(s);
  if (isHeld(s.agents[name])) ownerDecides(HOLDS, 'release', s.agents[name]);
  console.log(`Added ${name}: ${s.agents[name]}`);
  if (!o.id) console.log(`Its key: ${file}\nGive that file only to this agent. Whoever has it can use your AI.`);
  console.log('Stop and start ACPAR to let it in.');
}

function remove(name) {
  const s = readSettings();
  const did = s.agents[checkName(name)] || stop(`"${name}" is not on the list.`);
  if (name === OWN) stop('That is this computer. Stop ACPAR instead.');
  delete s.agents[name];
  writeSettings(s);
  // A running gate still has the old list, but reads holds every second.
  if (fs.existsSync(DATA) && !Object.values(s.agents).includes(did)) ownerDecides(HOLDS, 'hold', did, 'removed');
  // Its key opens nothing any more. A key added with --id never was on this computer.
  const file = path.join(HOME, 'keys', `${name}.json`);
  if (fs.existsSync(file) && JSON.parse(fs.readFileSync(file, 'utf8')).did === did) fs.rmSync(file);
  console.log(`Removed ${name}, and its key on this computer. A running lock shuts it out within a second.`);
}

function list() {
  const s = readSettings();
  for (const [name, did] of Object.entries(s.agents)) console.log(`${name}\n  ${did}${isHeld(did) ? '\n  ON HOLD. To let it back in: ' + (name === OWN ? `acpar trust --about ${did}` : releaseCommand(did)) : ''}`);
  if (isHeld(EVERYONE)) console.log(`EVERYONE is on hold. To let them back in: ${releaseCommand('all')}`);
}

function autostart(choice) {
  if (!['on', 'off'].includes(choice)) stop('Say "acpar autostart on" or "acpar autostart off".');
  if (process.platform !== 'linux') stop('This works only on Linux so far. Run "acpar start" after you turn the computer on.');
  const system = (command, args) => {
    const r = spawnSync(command, args, { encoding: 'utf8' });
    if (r.status !== 0) stop(`${command} ${args.join(' ')} failed: ${(r.stderr || r.error?.message || '').trim()}`);
  };
  if (choice === 'off') {
    if (!fs.existsSync(UNIT)) return console.log('Autostart is already off.');
    system('systemctl', ['--user', 'disable', '--now', 'acpar']);
    fs.rmSync(UNIT);
    return console.log('Stopped, and it no longer starts by itself.');
  }
  const s = readSettings();
  if (!s.ai) stop('No AI server is set. Start yours, then run "acpar setup".');
  // In a unit file, % and quotes have a meaning of their own.
  const quote = (text) => (/["\\\n]/.test(text) ? stop(`Cannot use this path: ${text}`) : `"${text.replaceAll('%', '%%').replaceAll('$', '$$$$')}"`);
  fs.mkdirSync(path.dirname(UNIT), { recursive: true });
  fs.writeFileSync(
    UNIT,
    `[Unit]
Description=ACPAR, the lock in front of your AI server

[Service]
Environment=${quote(`ACPAR_HOME=${HOME}`).replaceAll('$$', '$')}
ExecStart=${quote(process.execPath)} ${quote(fileURLToPath(import.meta.url))} start
Restart=on-failure
RestartSec=5

[Install]
WantedBy=default.target
`
  );
  system('systemctl', ['--user', 'daemon-reload']);
  system('systemctl', ['--user', 'enable', 'acpar']);
  system('systemctl', ['--user', 'restart', 'acpar']);
  const user = os.userInfo().username;
  const stays = spawnSync('loginctl', ['enable-linger', user]).status === 0;
  console.log(stays ? 'ACPAR is running, and starts with this computer.' : `ACPAR is running, but stops when you log out. To keep it on: sudo loginctl enable-linger ${user}`);
  console.log('After a change, run "systemctl --user restart acpar". Its messages: journalctl --user -u acpar');
}

function phone(o, choice) {
  const s = readSettings();
  if (choice === 'off') {
    delete s.phoneAddress;
    delete s.gate.APPROVE_PATHS;
    writeSettings(s);
    return console.log('Off. Stop and start ACPAR to close the page.');
  }
  if (choice) stop('Say "acpar phone --address https://..." or "acpar phone off".');
  const before = JSON.stringify(s);
  if (o.address) {
    const url = new URL(o.address);
    if (url.protocol !== 'https:') stop('--address must start with https://. Phones allow alerts only there.');
    s.phoneAddress = url.origin;
  }
  if (!s.phoneAddress) stop('Say which address your phone can open: acpar phone --address https://...\nPHONE_ALERTS.md shows how to get one for free.');
  if (o.ask) {
    if (o.ask.split(',').some((p) => !/^\/[^?#%\\\s]*$/.test(p.trim()))) stop('--ask must list plain paths, such as /api/pull,/api/delete.');
    s.gate.APPROVE_PATHS = o.ask;
  }
  writeSettings(s);
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  const changed = JSON.stringify(s) !== before;
  console.log(`${changed ? 'Saved. First stop and start ACPAR. Then, on' : 'On'} your phone, open:

  ${s.phoneAddress}/acpar/owner

Type this code there within 10 minutes: ${newPhoneCode(DATA)}
On an iPhone, first tap Share, then Add to Home Screen, and open it from there.
Anyone with this code can become an owner. Never give it to an agent.`);
}

function button(words) {
  const [name, ...command] = words;
  readSettings();
  if (!command.length || !checkButton(name, command)) stop('Give a name and a command, such as: acpar button "Restart Ollama" systemctl --user restart ollama');
  fs.mkdirSync(DATA, { recursive: true, mode: 0o700 });
  const buttons = readButtons(DATA);
  if (command.length === 1 && command[0] === 'off') {
    if (!Object.hasOwn(buttons, name)) stop(`There is no button called "${name}".`);
    delete buttons[name];
    writeButtons(DATA, buttons);
    return console.log(`Removed the button "${name}".`);
  }
  writeButtons(DATA, { ...buttons, [name]: command });
  console.log(`Your phone page now has the button "${name}". It runs, with nothing added: ${command.join(' ')}\nIt can do whatever your user can do here, so test the command in this terminal first.`);
}

const EASY = { phone, setup, start, check, add, remove: (o, name) => remove(name), list, autostart: (o, choice) => autostart(choice) };

const [command, ...rest] = process.argv.slice(2);
try {
  if (!command || (['help', '--help', '-h'].includes(command) && rest[0] !== 'all')) console.log(HELP);
  else if (command === 'button') button(rest);
  else if (Object.hasOwn(EASY, command)) {
    const { values, positionals } = parseArgs({ args: rest, allowPositionals: true, options: { ai: { type: 'string' }, address: { type: 'string' }, id: { type: 'string' }, docker: { type: 'string' }, ask: { type: 'string' } } });
    await EASY[command](values, positionals[0]);
  } else {
    const has = (name) => rest.some((a) => a === name || a.startsWith(`${name}=`));
    if (command === 'connect' && !has('--key')) process.argv.push('--key', OWN_KEY);
    if (['block', 'release', 'trust', 'blocked', 'add-phone', 'phones', 'color'].includes(command) && !has('--data')) process.argv.push('--data', DATA);
    await import('./cli.js');
  }
} catch (err) {
  console.error(err instanceof Problem || String(err.code).startsWith('ERR_') ? err.message : `Failed: ${err.message}`);
  process.exit(1);
}
