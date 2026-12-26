/**
 * The owner's OK, given on a separate device.
 *
 * Requests to the paths in APPROVE_PATHS wait until the owner says yes on a phone or another
 * computer. Every yes is signed by a passkey (WebAuthn) that never leaves that device, and covers
 * one exact request: agent, method, path and body. An agent on the server cannot make one.
 *
 * Saying no, shutting an agent out and stopping everyone need only an open session, so the safe
 * choices are quick. Nothing is approved by waiting: no answer means no.
 *
 * The same signature protects the few commands in commands.js, such as letting an agent back in.
 *
 * The page can be added to the phone's home screen and can receive pop-up alerts. See push.js.
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { canonicalize, sha256Hex } from '../acpar/core.js';
import { rank } from './color.js';
import { CommandError } from './commands.js';

const MAX_BODY = 20_000; // what the owner cannot read in full cannot be approved
const MAX_WAITING = 5;
const KEEP_SECONDS = 15 * 60;
const COOLDOWN_SECONDS = 10 * 60;
const SESSION_SECONDS = 3600;
const LOGIN_SECONDS = 120;
const CODE_SECONDS = 10 * 60;
const KEEP_ALERTS = 30;
const MAX_PREPARED = 20;

const now = () => Math.floor(Date.now() / 1000);
const sha256 = (data) => crypto.createHash('sha256').update(data).digest();
const phonesFile = (dir) => path.join(dir, 'phones.json');
const codeFile = (dir) => path.join(dir, 'add-phone.json');
const cleanCode = (code) => String(code).toUpperCase().replace(/[^A-Z0-9]/g, '');

export class OwnerError extends Error {}
const fail = (message) => {
  throw new OwnerError(message);
};

export const readPhones = (dir) => (fs.existsSync(phonesFile(dir)) ? JSON.parse(fs.readFileSync(phonesFile(dir), 'utf8')) : []);

export function writePhones(dir, phones) {
  fs.writeFileSync(`${phonesFile(dir)}.new`, `${JSON.stringify(phones, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(`${phonesFile(dir)}.new`, phonesFile(dir));
}

/** Makes the one-time code that lets the next device become an owner's device. */
export function newPhoneCode(dir) {
  const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const code = Array.from({ length: 12 }, () => letters[crypto.randomInt(letters.length)]).join('');
  fs.writeFileSync(codeFile(dir), JSON.stringify({ hash: sha256(code).toString('hex'), exp: now() + CODE_SECONDS }), { mode: 0o600 });
  return code.match(/.{4}/g).join('-');
}

/** Invisible and text-reversing characters could make a request look harmless, so they are spelled out. */
export const showText = (text) => text.replace(/[^\P{C}\n\t]|[\p{Zl}\p{Zp}\u034f\u115f\u1160\u2800\u3164\ufe00-\ufe0f\uffa0\u{e0100}-\u{e01ef}]/gu, (c) => `\\u{${c.codePointAt(0).toString(16)}}`);

/** What the passkey signs to approve one request. Anyone with the evidence entry can work it out again. */
export const approvalChallenge = async ({ id, signer, aud, method, path: target, body }) =>
  Buffer.from(await sha256Hex(canonicalize({ type: 'approve', id, signer, aud, method, path: target, body })), 'hex');

/** What the passkey signs to run one command. `text` is the sentence the owner saw. */
export const commandChallenge = async ({ id, text }) => Buffer.from(await sha256Hex(canonicalize({ type: 'command', id, text })), 'hex');

const bytes = (value) => (typeof value === 'string' && /^[A-Za-z0-9_-]{1,8000}$/.test(value) ? Buffer.from(value, 'base64url') : fail('Unreadable answer from the device.'));

function readClientData(encoded, { type, origins }) {
  const raw = bytes(encoded);
  let data;
  try {
    data = JSON.parse(raw.toString('utf8'));
  } catch {
    fail('Unreadable answer from the device.');
  }
  if (data?.type !== type || !origins.includes(data.origin) || data.crossOrigin === true) fail('This answer was made for a different page.');
  return { raw, challenge: bytes(data.challenge) };
}

/** Checks one passkey signature. Returns the challenge it signed. */
export function checkAssertion(assertion, phone, origins) {
  const { raw, challenge } = readClientData(assertion?.clientDataJSON, { type: 'webauthn.get', origins });
  const auth = bytes(assertion.authenticatorData);
  const host = new URL(JSON.parse(raw).origin).hostname;
  if (auth.length < 37 || !auth.subarray(0, 32).equals(sha256(host))) fail('This answer was made for a different site.');
  // Bit 0: somebody touched the device. Bit 2: the device checked who, by face, fingerprint or PIN.
  if ((auth[32] & 0b101) !== 0b101) fail('The device did not check that it was you.');
  const key = crypto.createPublicKey({ key: Buffer.from(phone.publicKey, 'base64url'), format: 'der', type: 'spki' });
  let valid = false;
  try {
    valid = crypto.verify('sha256', Buffer.concat([auth, sha256(raw)]), key, bytes(assertion.signature));
  } catch {
    valid = false;
  }
  if (!valid) fail('The signature from the device is not valid.');
  return challenge;
}

/** The last alerts, so the page can explain a pop-up. The words are fixed, except `about`. */
export function openAlerts(dir) {
  const file = path.join(dir, 'recent-alerts.json');
  const read = () => {
    try {
      return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
      return []; // Only a list to look back at. A damaged one must not stop new alerts.
    }
  };
  return {
    read,
    add(alert) {
      fs.writeFileSync(`${file}.new`, `${JSON.stringify([{ time: new Date().toISOString(), ...alert }, ...read()].slice(0, KEEP_ALERTS), null, 2)}\n`, { mode: 0o600 });
      fs.renameSync(`${file}.new`, file);
    },
  };
}

/**
 * dir:     DATA_DIR
 * origins: the addresses the owner's page may be opened at
 * held:    (id) => why it is on hold, or null
 * onHold:  (id or '*') shuts out one agent, or everyone
 * notify:  called when something new waits for the owner
 * push:    from openPush(), to send pop-up alerts to the owner's devices
 * alerts:  from openAlerts()
 * commands: from openCommands()
 * names:   identifier -> the owner's own name for an agent
 * color:   () => the server's alert color now
 * onRaise: (color) => makes it stricter
 * onCommand: async (entry) => writes a confirmed command to the record before it runs
 */
export function openOwner({ dir, origins, held, onHold, notify = () => {}, push = null, alerts = null, commands = null, onCommand = async () => {}, names = new Map(), color = () => null, onRaise = () => {}, waitSeconds = 120 }) {
  const secret = crypto.randomBytes(32);
  const sessions = new Map(); // token -> { phone, exp }
  const usedLogins = new Map();
  const waiting = new Map(); // id -> request
  const cooling = new Map(); // agent -> until

  const mac = (text) => crypto.createHmac('sha256', secret).update(text).digest('hex');
  function loginChallenge() {
    const text = `${now()}.${crypto.randomBytes(16).toString('hex')}`;
    return Buffer.from(`${text}.${mac(text)}`).toString('base64url');
  }
  function checkLoginChallenge(challenge) {
    const [at, random, given] = challenge.toString('utf8').split('.');
    if (given !== mac(`${at}.${random}`) || Number(at) < now() - LOGIN_SECONDS) fail('That took too long. Please try again.');
    for (const [k, t] of usedLogins) if (t < now() - LOGIN_SECONDS) usedLogins.delete(k);
    if (usedLogins.has(random)) fail('That sign-in was already used.');
    return () => usedLogins.set(random, now());
  }

  const phoneOf = (assertion) => readPhones(dir).find((p) => p.id === assertion?.id) || fail('This device is not registered with this gate.');

  function add({ code, id, publicKey, alg, name, clientDataJSON }) {
    const file = codeFile(dir);
    const saved = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
    if (!saved || saved.exp < now() || !crypto.timingSafeEqual(Buffer.from(saved.hash, 'hex'), sha256(cleanCode(code)))) {
      fail('That code is wrong or too old. Run add-phone again on the server.');
    }
    checkLoginChallenge(readClientData(clientDataJSON, { type: 'webauthn.create', origins }).challenge)();
    if (![-7, -257].includes(alg)) fail('This device uses a kind of key that this gate cannot check.');
    bytes(id);
    try {
      crypto.createPublicKey({ key: bytes(publicKey), format: 'der', type: 'spki' });
    } catch {
      fail('Unreadable key from the device.');
    }
    fs.unlinkSync(file); // works once
    const label = showText(String(name || 'device')).replace(/\n/g, ' ').slice(0, 40);
    writePhones(dir, [...readPhones(dir).filter((p) => p.id !== id), { id, publicKey, alg, name: label, added: new Date().toISOString() }]);
  }

  function login(assertion) {
    const spend = checkLoginChallenge(checkAssertion(assertion, phoneOf(assertion), origins));
    spend();
    for (const [k, s] of sessions) if (s.exp < now()) sessions.delete(k);
    const session = crypto.randomBytes(32).toString('hex');
    sessions.set(session, { phone: assertion.id, exp: now() + SESSION_SECONDS });
    return session;
  }

  function checkSession(token) {
    const s = sessions.get(token);
    // A device that was removed stops working at once.
    if (!s || s.exp < now() || !readPhones(dir).some((p) => p.id === s.phone)) fail('Please sign in again.');
    return s.phone;
  }

  const coolDown = (r) => r.ids.forEach((id) => cooling.set(id, now() + COOLDOWN_SECONDS));
  function finish(r, answer) {
    r.answer = answer;
    if (answer !== 'yes') {
      waiting.delete(r.id);
      coolDown(r);
    }
    r.wake.forEach((f) => f());
  }
  function tidy() {
    for (const r of waiting.values()) {
      if (r.answer === 'yes') {
        if (r.exp < now()) waiting.delete(r.id);
      } else if (r.exp < now() || held(r.signer)) finish(r, 'none');
    }
    for (const [id, until] of cooling) if (until < now()) cooling.delete(id);
  }

  /**
   * Waits for the owner. Resolves to { approval } once, or to { status, code, message }.
   * If the caller gives up first, it can send the same request again: the question stays open.
   */
  async function ask({ ids, signer, name, aud, method, path: target, bytes: raw, body, res }) {
    tidy();
    if (!readPhones(dir).length) return { status: 403, code: 'no-owner-device', message: 'The owner has not set up a device to approve this.' };
    const key = canonicalize([signer, aud, method, target, body]);
    let r = [...waiting.values()].find((w) => w.key === key);
    if (!r) {
      let text;
      try {
        text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(raw);
      } catch {
        text = null;
      }
      if (text === null || raw.length > MAX_BODY) return { status: 403, code: 'cannot-be-shown', message: 'The owner can approve only short requests made of plain text.' };
      if (ids.some((id) => cooling.has(id))) return { status: 429, code: 'asked-too-soon', message: 'The owner said no or did not answer. Wait before asking again.' };
      const mine = [...waiting.values()].filter((w) => w.answer !== 'yes');
      if (mine.length >= MAX_WAITING || mine.some((w) => w.ids.some((id) => ids.includes(id)))) {
        return { status: 429, code: 'already-asking', message: 'Another request is still waiting for the owner.' };
      }
      const id = crypto.randomBytes(16).toString('hex');
      r = { id, key, ids, signer, name, aud, method, path: target, text, body, at: now(), exp: now() + KEEP_SECONDS, answer: null, wake: new Set() };
      waiting.set(id, r);
      notify();
    }
    if (!r.answer) {
      await new Promise((resolve) => {
        const done = () => {
          clearTimeout(timer);
          r.wake.delete(done);
          resolve();
        };
        const timer = setTimeout(done, waitSeconds * 1000);
        r.wake.add(done);
        res.on('close', done);
        if (res.destroyed) done();
      });
    }
    if (res.destroyed) return { status: 499, code: 'caller-left', message: 'The caller left.' };
    if (r.answer === 'yes' && r.exp >= now() && waiting.delete(r.id)) return { approval: r.approval };
    if (r.answer === 'yes') return { status: 403, code: 'approval-used', message: 'That approval was already used or ran out.' };
    if (r.answer) return { status: 403, code: 'owner-said-no', message: 'The owner did not approve this.' };
    return { status: 403, code: 'waiting-for-owner', message: 'The owner has not answered yet. Send the same request again to keep waiting.' };
  }

  async function list() {
    tidy();
    const open = [...waiting.values()].filter((r) => !r.answer);
    return Promise.all(
      open.map(async (r) => ({
        id: r.id,
        agent: r.signer,
        yourName: names.get(r.signer) || '',
        callsItself: r.name ? showText(r.name) : null,
        method: showText(r.method),
        path: showText(r.path),
        text: showText(r.text),
        seconds: r.exp - now(),
        challenge: (await approvalChallenge(r)).toString('base64url'),
      }))
    );
  }

  async function answer({ id, answer: choice, assertion }) {
    tidy();
    const r = waiting.get(id);
    if (!r || r.answer) fail('That request is no longer waiting.');
    if (choice === 'yes') {
      const expected = await approvalChallenge(r);
      const signed = checkAssertion(assertion, phoneOf(assertion), origins);
      if (!signed.equals(expected)) fail('This OK was given for a different request.');
      if (r.answer || held(r.signer)) fail('That request is no longer waiting.');
      const { authenticatorData, clientDataJSON, signature } = assertion;
      r.approval = { id, device: assertion.id, authenticatorData, clientDataJSON, signature };
    } else if (choice === 'block') {
      onHold(r.signer);
    } else if (choice !== 'no') fail('Unknown answer.');
    finish(r, choice);
  }

  const prepared = new Map(); // id -> a command that waits for the owner's signature
  let busy = false;
  async function prepareCommand({ command, about }, phone) {
    for (const [k, c] of prepared) if (c.exp < now()) prepared.delete(k);
    if (prepared.size >= MAX_PREPARED) fail('Too many commands at once. Wait a minute.');
    const { text, go } = await commands.prepare(command, about);
    const id = crypto.randomBytes(16).toString('hex');
    prepared.set(id, { text: showText(text), go, phone, exp: now() + LOGIN_SECONDS });
    return { id, text: showText(text), challenge: (await commandChallenge({ id, text: showText(text) })).toString('base64url') };
  }
  async function runCommand({ id, assertion }, phone) {
    const c = prepared.get(id);
    if (!c || c.exp < now() || c.phone !== phone) fail('That took too long. Please try again.');
    const signed = checkAssertion(assertion, phoneOf(assertion), origins);
    if (!signed.equals(await commandChallenge({ id, text: c.text }))) fail('This OK was given for something else.');
    if (busy) fail('Another command is still running.');
    if (!prepared.delete(id)) fail('That was already done.');
    busy = true;
    try {
      const { authenticatorData, clientDataJSON, signature } = assertion;
      await onCommand({ id, text: c.text, approval: { device: assertion.id, authenticatorData, clientDataJSON, signature } });
      const { ok = true, text = 'Done.', said = '' } = (await c.go()) || {};
      return { done: ok, text, said: showText(said.replace(/\x1b\[[0-9;]*m/g, '').replace(/\r\n/g, '\n')) };
    } finally {
      busy = false;
    }
  }

  /** The owner's page. Returns true if it handled the request. */
  async function handle(req, res, pathname, body) {
    if (pathname !== '/acpar/owner' && !pathname.startsWith('/acpar/owner/')) return false;
    const send = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(data));
      return true;
    };
    if (pathname === '/acpar/owner') {
      if (req.method !== 'GET') return send(405, { ok: false, error: 'Use GET.' });
      res.writeHead(200, PAGE_HEADERS);
      res.end(PAGE);
      return true;
    }
    const call = pathname.slice('/acpar/owner/'.length);
    if (req.method === 'GET' && Object.hasOwn(FILES, call)) {
      const [type, content] = FILES[call];
      res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Service-Worker-Allowed': '/acpar/owner' });
      res.end(content);
      return true;
    }
    try {
      if (req.method !== 'POST') fail('Use POST.');
      if (body.length > 100_000) fail('Too large.');
      let json;
      try {
        json = JSON.parse(body.toString('utf8'));
      } catch {
        json = null;
      }
      if (!json || typeof json !== 'object') fail('Send a JSON body.');
      if (call === 'start') return send(200, { ok: true, challenge: loginChallenge(), devices: readPhones(dir).map((p) => p.id) });
      if (call === 'add') return add(json), send(200, { ok: true });
      if (call === 'login') return send(200, { ok: true, session: login(json) });
      const phone = checkSession((req.headers.authorization || '').replace(/^Bearer /, ''));
      if (call === 'waiting') return send(200, { ok: true, waiting: await list(), stopped: Boolean(held('*')), color: color(), alerts: alerts?.read() || [], push: push ? { key: push.publicKey(), on: push.isOn(phone) } : null });
      if (call === 'answer') return await answer(json), send(200, { ok: true });
      if (call === 'stop') return onHold('*'), send(200, { ok: true });
      // Making things stricter is quick, like stopping. Going back needs the passkey, as a command.
      if (call === 'raise') {
        if (rank(json.color) <= rank(color()?.color)) fail('Your server is already that strict.');
        return onRaise(json.color), send(200, { ok: true });
      }
      if (commands && call === 'status') return send(200, { ok: true, ...(await commands.status()) });
      if (commands && call === 'prepare') return send(200, { ok: true, ...(await prepareCommand(json, phone)) });
      if (commands && call === 'run') return send(200, { ok: true, ...(await runCommand(json, phone)) });
      if (push && call === 'alerts-on') {
        // The pop-up opens the address this page is at now.
        if (!origins.includes(req.headers.origin)) fail('Open this page at its usual address.');
        if (!push.add(phone, req.headers.origin, json.subscription)) fail('This browser uses a message carrier that the gate does not know.');
        return send(200, { ok: true });
      }
      if (push && call === 'alerts-off') return push.off(phone), send(200, { ok: true });
      if (push && call === 'alerts-test') {
        if (json.later === true) {
          // Time to lock the phone first. One at a time for each phone.
          if (!testsLater.has(phone)) {
            testsLater.set(phone, setTimeout(() => {
              testsLater.delete(phone);
              push.test(phone).catch((err) => console.error(JSON.stringify({ event: 'phone_test_failed', why: String(err.message) })));
            }, TEST_LATER_MS).unref());
          }
          return send(200, { ok: true });
        }
        const { result, why } = await push.test(phone);
        if (result === 'gone') fail('Notifications are off on this phone. Turn them on again.');
        if (result !== 'ok') fail(`The test could not be sent (${why}). Check that the server can reach the internet.`);
        return send(200, { ok: true });
      }
      return send(404, { ok: false, error: 'Not found.' });
    } catch (err) {
      if (err instanceof OwnerError || err instanceof CommandError) return send(403, { ok: false, error: err.message });
      throw err;
    }
  }

  return { ask, handle };
}

const TEST_LATER_MS = 20_000;
const testsLater = new Map();

const PAGE = fs.readFileSync(new URL('./owner-page.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const inline = (tag) => `'sha256-${sha256(PAGE.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`))[1]).toString('base64')}'`;
const PAGE_HEADERS = {
  'Content-Type': 'text/html; charset=utf-8',
  'Cache-Control': 'no-store',
  'Content-Security-Policy': `default-src 'none'; script-src ${inline('script')}; style-src ${inline('style')}; connect-src 'self'; img-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
};

const MANIFEST = {
  id: '/acpar/owner',
  name: 'ACPAR: your AI server',
  short_name: 'ACPAR',
  start_url: '/acpar/owner',
  scope: '/acpar/owner',
  display: 'standalone',
  background_color: '#ffffff',
  theme_color: '#ffffff',
  icons: [{ src: '/acpar/owner/icon.png', sizes: '512x512', type: 'image/png' }],
};
const FILES = {
  'app.webmanifest': ['application/manifest+json', JSON.stringify(MANIFEST)],
  'worker.js': ['text/javascript; charset=utf-8', fs.readFileSync(new URL('./owner-worker.js', import.meta.url))],
  'icon.png': ['image/png', fs.readFileSync(new URL('./owner-icon.png', import.meta.url))],
};
