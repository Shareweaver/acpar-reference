/**
 * What the owner can do to the server from their phone. The list is short and fixed on purpose:
 * nothing typed on a phone, or sent by anyone else, is ever run as a command.
 *
 *   release, hold     let one agent back in, or shut it out. "*" releases a full stop
 *   delete-model      remove one model from Ollama
 *   button            run a command that the owner wrote into DATA_DIR/phone-buttons.json on the server
 *   color             lower the alert color, or raise it
 *
 * owner.js asks for a passkey signature over the exact text of each one before it runs.
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { HOURS, setColor } from './color.js';
import { EVERYONE, holdIsActive, ownerDecides, readHolds } from './immune.js';

const MAX_OUTPUT = 4000;
const COLOR_TEXT = {
  green: 'Go back to green. Your normal settings apply again.',
  yellow: `Set your server to yellow for ${HOURS.yellow} hours. Your own agents keep working, more slowly, and cannot change models without your OK.`,
  red: `Set your server to red for ${HOURS.red} hours, then yellow. Your own agents can only use the models you have.`,
};

export class CommandError extends Error {}
const fail = (message) => {
  throw new CommandError(message);
};

/** Every letter outside plain English is spelled out, so two names that look alike can be told apart. */
export const spellOut = (name) => name.replace(/[^\x20-\x5b\x5d-\x7e]/gu, (c) => `\\u{${c.codePointAt(0).toString(16)}}`);

export const buttonsFile = (dir) => path.join(dir, 'phone-buttons.json');

/** { "Restart Ollama": ["systemctl", "restart", "ollama"] }. No shell reads these words. */
export function readButtons(dir) {
  const file = buttonsFile(dir);
  if (!fs.existsSync(file)) return {};
  if (process.platform !== 'win32') {
    for (const p of [dir, file]) {
      const { uid, mode } = fs.statSync(p);
      if (mode & 0o022 || ![0, process.getuid()].includes(uid)) fail(`Someone else can change ${p}, so your buttons are off. It must belong to the user that runs the gate, and only that user may write to it.`);
    }
  }
  let buttons;
  try {
    buttons = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    fail(`${file} cannot be read, so your buttons are off.`);
  }
  const good = buttons && typeof buttons === 'object' && !Array.isArray(buttons)
    && Object.entries(buttons).every(([name, words]) => checkButton(name, words));
  if (!good) fail(`${file} has a mistake in it, so your buttons are off.`);
  return buttons;
}

export const checkButton = (name, words) =>
  /^[\x20-\x7e]{1,40}$/.test(name) && Array.isArray(words) && words.length > 0 && words.every((w) => typeof w === 'string' && w && !/[\p{C}]/u.test(w));

export function writeButtons(dir, buttons) {
  fs.writeFileSync(`${buttonsFile(dir)}.new`, `${JSON.stringify(buttons, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(`${buttonsFile(dir)}.new`, buttonsFile(dir));
}

// Windows may look for a program in the current folder first, so that is a folder of ours.
const start = (program, words, cwd) => spawn(program, words, { cwd, shell: false, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });

/** Runs one program, with a time limit. Resolves to what it printed last. */
function run([program, ...words], { seconds, cwd }) {
  return new Promise((resolve) => {
    let child;
    try {
      child = start(program, words, cwd);
    } catch (err) {
      return resolve({ ok: false, text: `It could not start (${err.code || err.name}).` });
    }
    let said = '';
    const keep = (d) => (said = (said + d).slice(-MAX_OUTPUT));
    child.stdout.on('data', keep);
    child.stderr.on('data', keep);
    let late = false;
    const done = (ok, text) => {
      clearTimeout(timer);
      // A program it started may live on and keep these open.
      child.stdout.destroy();
      child.stderr.destroy();
      resolve({ ok, text, said });
    };
    const timer = setTimeout(() => {
      late = true;
      child.kill('SIGKILL');
    }, seconds * 1000);
    child.on('error', (err) => done(false, `It could not start (${err.code || err.name}).`));
    child.on('exit', (code) => setTimeout(() => done(code === 0, late ? `It was stopped after ${seconds} seconds.` : code === 0 ? 'Done.' : `It ended with error ${code}.`), 50));
  });
}

/**
 * dir:       DATA_DIR
 * holdsFile: where holds are kept
 * cut:       (id) => ends an agent's open answers
 * ai:        the AI server's origin, or ''
 * agents:    identifiers the owner let in
 * names:     identifier -> the owner's own name for it
 */
export function openCommands({ dir, holdsFile, cut, ai, agents, names = new Map(), seconds = 60 }) {
  async function models() {
    if (!ai) return null;
    let answers = false;
    const ask = async (at) => {
      const res = await fetch(ai + at, { signal: AbortSignal.timeout(3000), redirect: 'manual' });
      answers = true; // Even a refusal shows that it is running.
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    };
    try {
      return { list: (await ask('/api/tags')).models.map((m) => ({ name: String(m.name), size: Number(m.size) || 0 })), canDelete: true };
    } catch {
      try {
        return { list: (await ask('/v1/models')).data.map((m) => ({ name: String(m.id), size: 0 })), canDelete: false };
      } catch {
        return answers ? { list: [], canDelete: false } : null;
      }
    }
  }

  function everyAgent() {
    const latest = new Map(readHolds(holdsFile).map((e) => [e.about, e]));
    // One that was removed on the server can come back only there.
    const removed = (id) => holdIsActive(latest.get(id)) && latest.get(id).reason === 'removed';
    const ids = new Set([...agents, ...[...latest.values()].filter((e) => holdIsActive(e) && e.about !== EVERYONE).map((e) => e.about)]);
    return [...ids].filter((id) => !removed(id)).map((id) => ({ id, name: names.get(id) || '', held: holdIsActive(latest.get(id)) }));
  }

  /** Shutting out a trusted agent and letting it back in should not cost it that trust. */
  const wasTrusted = (id) => readHolds(holdsFile).filter((e) => e.about === id && e.action !== 'hold').at(-1)?.action === 'trust';

  async function status() {
    const found = await models();
    let buttons = [];
    let problem = '';
    try {
      buttons = Object.keys(readButtons(dir));
    } catch (err) {
      if (!(err instanceof CommandError)) throw err;
      problem = err.message;
    }
    let freeDisk = null;
    try {
      const { bavail, bsize } = fs.statfsSync(dir);
      freeDisk = bavail * bsize;
    } catch {
      // Not every system can tell.
    }
    return {
      ai: ai ? Boolean(found) : null,
      // `id` is what the phone sends back. The name was chosen by whoever made the model.
      models: (found?.list || []).slice(0, 100).map((m) => ({ id: m.name, name: spellOut(m.name), size: m.size })),
      canDelete: Boolean(found?.canDelete),
      agents: everyAgent(),
      buttons,
      problem,
      freeDisk,
      onSeconds: Math.floor(os.uptime()),
    };
  }

  /** Checks one command. Returns the text the owner confirms, and how to run it. */
  async function prepare(command, about) {
    if (typeof about !== 'string') fail('Unknown command.');
    const nameOf = (id) => (names.get(id) ? `${names.get(id)} (${id})` : id);
    if (command === 'release' && about === EVERYONE) {
      return { text: 'Let all agents back in. Agents on hold for their own reasons stay out.', go: () => ownerDecides(holdsFile, 'release', EVERYONE) };
    }
    if (command === 'release' || command === 'hold') {
      const agent = everyAgent().find((a) => a.id === about) || fail('This gate does not know that agent.');
      if (command === 'release') return { text: `Let this agent back in: ${nameOf(agent.id)}`, go: () => ownerDecides(holdsFile, wasTrusted(agent.id) ? 'trust' : 'release', agent.id) };
      return {
        text: `Shut out this agent: ${nameOf(agent.id)}`,
        go() {
          ownerDecides(holdsFile, 'hold', agent.id);
          cut(agent.id);
        },
      };
    }
    if (command === 'delete-model') {
      const found = await models();
      if (!found?.canDelete || !found.list.some((m) => m.name === about)) fail('Your AI server does not have that model now.');
      return {
        text: `Delete this model from your server: ${spellOut(about)}`,
        async go() {
          const res = await fetch(`${ai}/api/delete`, { method: 'DELETE', body: JSON.stringify({ model: about }), redirect: 'manual', signal: AbortSignal.timeout(30_000) }).catch(() => null);
          if (!res?.ok) return { ok: false, text: `Your AI server did not delete it${res ? ` (error ${res.status})` : ''}.` };
          return undefined;
        },
      };
    }
    if (command === 'color' && Object.hasOwn(COLOR_TEXT, about)) return { text: COLOR_TEXT[about], go: () => void setColor(dir, about) };
    if (command === 'button') {
      const buttons = readButtons(dir);
      if (!Object.hasOwn(buttons, about)) fail('There is no such button any more.');
      // The words are fixed here, so a later change to the file cannot swap what was confirmed.
      const words = buttons[about];
      return { text: `${about}. This runs on your server: ${words.map((w) => (/^[\w@%+=:,./\\-]+$/.test(w) ? w : JSON.stringify(w))).join(' ')}`, go: () => run(words, { seconds, cwd: dir }) };
    }
    return fail('Unknown command.');
  }

  return { status, prepare };
}
