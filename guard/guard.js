/** The guard: looks, compares, tells the owner, and asks the gate to hold an agent if the owner allowed that. */

import fs from 'node:fs';
import path from 'node:path';
import { signBadge } from '../acpar/badge.js';
import { generateKeyFile, isDid, loadKeyFile, publicKeyFromDid, signStatement } from '../acpar/core.js';
import { ALERTS, checkEntries, checkServer, clean, HOLDS, YELLOWS } from './detect.js';
import { findExposed, lookAtFiles, lookAtOllama, ownAddress, readRecord, sensitiveFiles } from './look.js';
import { looksBad } from './opinion.js';
import { BUILT_IN, openRules } from './rules.js';

const HOLDS_PER_HOUR = 3;
const DAY = 86_400_000;
const BADGE_HOURS = 24;
const MAX_UNSENT = 50;

export const DEFAULTS = {
  ollama: 'http://127.0.0.1:11434',
  gate: 'http://127.0.0.1:8788', // where the gate listens on this computer
  gateAddress: '', // the gate's PUBLIC_URL, if it has one
  gateData: '', // the gate's DATA_DIR, to watch what agents do. The gate needs EVIDENCE=1
  hold: false, // true lets the guard ask the gate to put an agent on hold
  yellow: false, // true lets the guard turn the gate to yellow alert. Only you can go back to green early
  phone: false, // true sends new alerts to your phone, through the gate
  neverHold: [],
  adminAgents: [], // agents that may add, change and delete models
  watchFiles: [], // more files to watch for changes
  badgeFor: [], // your agents that get a badge while everything here is in order
  opinionFrom: '', // a model on this computer that gives a second opinion on new alerts
  rulesFrom: '', // whose signed rule updates you accept
};

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

/** Written beside the old file and then swapped, so a power cut cannot leave half a file. */
export function writeJson(file, data) {
  fs.writeFileSync(`${file}.new`, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(`${file}.new`, file);
}

export function loadConfig(dir) {
  const file = path.join(dir, 'config.json');
  if (!fs.existsSync(file)) throw new Error(`There is no guard in ${dir} yet. Run "setup" first.`);
  const config = readJson(file);
  for (const [name, value] of Object.entries(config)) {
    if (!Object.hasOwn(DEFAULTS, name)) throw new Error(`config.json has an unknown setting: ${name}`);
    const good = Array.isArray(DEFAULTS[name]) ? Array.isArray(value) && value.every((v) => typeof v === 'string') : typeof value === typeof DEFAULTS[name];
    if (!good) throw new Error(`config.json has a wrong value for ${name}`);
  }
  const c = { ...DEFAULTS, ...config };
  for (const did of c.badgeFor) publicKeyFromDid(did); // refuses anything that is not an identifier
  c.ollama = ownAddress(c.ollama);
  c.gate = ownAddress(c.gate);
  c.gateAddress = c.gateAddress ? new URL(c.gateAddress).origin : c.gate;
  return c;
}

export async function setup(dir, settings = {}) {
  if (fs.existsSync(path.join(dir, 'config.json'))) throw new Error(`There is already a guard in ${dir}.`);
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  const key = await generateKeyFile();
  writeJson(path.join(dir, 'guard-key.json'), key);
  writeJson(path.join(dir, 'state.json'), { models: null, files: {}, raised: {}, next: 1, agents: [], strangers: {}, mark: null, holds: [] });
  writeJson(path.join(dir, 'config.json'), { ...DEFAULTS, ...settings });
  loadConfig(dir);
  return key.did;
}

/** The owner's "that was me" list. Only the owner's commands write it. */
export function loadAccepted(dir) {
  const file = path.join(dir, 'accepted.json');
  return new Map(fs.existsSync(file) ? Object.entries(readJson(file)) : []);
}

export function readAlerts(dir) {
  const file = path.join(dir, 'alerts.jsonl');
  if (!fs.existsSync(file)) return [];
  const accepted = loadAccepted(dir);
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).map((line) => JSON.parse(line))
    .map((a) => ({ ...a, accepted: accepted.has(a.key) }));
}

export function accept(dir, number) {
  const alert = readAlerts(dir).find((a) => a.number === number);
  if (!alert) throw new Error(`There is no alert ${number}.`);
  const accepted = loadAccepted(dir);
  accepted.set(alert.key, { at: new Date().toISOString() });
  if (alert.code === 'agent-unusual') accepted.set(`agent-unusual|${alert.subject}`, { at: new Date().toISOString(), value: alert.value });
  writeJson(path.join(dir, 'accepted.json'), Object.fromEntries(accepted));
  return alert;
}

/** The newest rules: the ones that came with the guard, or a signed update the owner installed. */
export async function loadRules(dir, config) {
  const file = path.join(dir, 'rules-installed.json');
  if (!fs.existsSync(file)) return { rules: BUILT_IN };
  try {
    const rules = await openRules(readJson(file), config.rulesFrom);
    return { rules: rules.version > BUILT_IN.version ? rules : BUILT_IN };
  } catch {
    return { rules: BUILT_IN, problem: 'The installed rules could not be trusted, so the built-in ones are in use. Run "rules undo".' };
  }
}

/**
 * Asks the gate to put one agent on hold. The request carries only the agent's identifier and a
 * fixed word. Returns what to tell the owner.
 */
async function askForHold(key, config, about) {
  const statement = await signStatement(key, 'report', config.gateAddress, { about, reason: 'abuse' });
  let res;
  try {
    res = await fetch(`${config.gate}/api/acpar/report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(statement),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { done: false, text: 'NOT on hold: the gate did not answer. Trying again.' };
  }
  // The gate answers with fixed words. Anything else is shown as unknown, never as success.
  const { outcome, code } = (await res.json().catch(() => null)) || {};
  if (res.ok && ['on-hold', 'already-on-hold'].includes(outcome)) {
    return { done: true, held: outcome === 'on-hold', text: 'The gate put this agent on hold for 24 hours. You can release it sooner.' };
  }
  const why = [outcome, code].find((w) => typeof w === 'string' && /^[a-z-]{1,40}$/.test(w)) || `error ${res.status}`;
  return { done: true, text: `NOT on hold: the gate said "${why}". Remove the agent yourself if you need to.` };
}

/** Asks the gate for yellow, with the fixed code of what was found. Returns what to tell the owner, or null to try again. */
async function askForYellow(key, config, { number, code }) {
  let res;
  try {
    res = await fetch(`${config.gate}/api/acpar/yellow`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(await signStatement(key, 'yellow', config.gateAddress, { code })),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return null;
  }
  const { outcome, code: why } = (await res.json().catch(() => null)) || {};
  if (res.ok && outcome === 'yellow') return `Alert ${number}: your server is on yellow alert.`;
  if (res.ok && outcome === 'already') return `Alert ${number}: your server was already on alert.`;
  if (res.ok && outcome === 'limit-reached') return `Alert ${number}: NOT on yellow alert again. The gate allows a guard this 3 times a day. Look at this yourself.`;
  if (res.status >= 500 || ['already-used', 'too-many'].includes(why)) return null;
  return `Alert ${number}: NOT on yellow alert. ${why === 'not-a-guard' ? 'Put this guard\'s identifier in the gate\'s GUARDS setting.' : `The gate refused it (error ${res.status}).`}`;
}

/**
 * Gives the gate one alert for the owner's phone: a fixed code, and what it is about. The gate
 * looks up the words itself. Returns done, or later if it is worth trying again.
 */
async function tellPhone(key, config, { number, code, subject }) {
  const statement = await signStatement(key, 'alert', config.gateAddress, { code, subject: clean(subject) });
  let res;
  try {
    res = await fetch(`${config.gate}/api/acpar/alert`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(statement),
      redirect: 'manual',
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    return { later: true };
  }
  const { outcome, code: why } = (await res.json().catch(() => null)) || {};
  if (res.ok && outcome === 'passed-on') return {};
  // A gate that has just started refuses what was signed in that second.
  if (res.status >= 500 || ['already-used', 'too-many'].includes(why)) return { later: true };
  if (outcome === 'no-phone') return { note: `Alert ${number} did not reach your phone: no phone has alerts turned on.` };
  const word = why === 'not-a-guard' ? 'put this guard\'s identifier in the gate\'s GUARDS setting' : `the gate refused it (error ${res.status})`;
  return { note: `Alert ${number} did not reach your phone: ${word}.` };
}

/**
 * Renews the badge of each agent the owner named, or takes it away. A badge says "this guard is
 * watching, and has nothing against this agent", so it needs a gate record, checks that worked, no
 * open high alert, and no open alert about the agent. If the guard stops, badges run out by themselves.
 */
async function renewBadges(dir, config, key, inOrder) {
  const folder = path.join(dir, 'badges');
  if (!config.badgeFor.length && !fs.existsSync(folder)) return [];
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const open = readAlerts(dir).filter((a) => !a.accepted);
  const notes = [];
  const names = new Set();
  for (const about of config.badgeFor) {
    const name = `${publicKeyFromDid(about)}.json`;
    const file = path.join(folder, name);
    if (!inOrder || open.some((a) => a.severity === 'high' || a.subject === about)) continue;
    names.add(name);
    const left = fs.existsSync(file) ? readJson(file).payload.exp - Date.now() / 1000 : 0;
    if (left > (BADGE_HOURS / 2) * 3600) continue;
    writeJson(file, await signBadge(key, { about, hours: BADGE_HOURS }));
    if (left <= 0) notes.push(`Made a badge for ${about}: ${file}`);
  }
  for (const name of fs.readdirSync(folder).filter((n) => n.endsWith('.json') && !names.has(n))) {
    fs.rmSync(path.join(folder, name));
    notes.push(`Took away the badge of did:acpar:${name.slice(0, -5)} until the open alerts are settled and everything can be checked.`);
  }
  return notes;
}

/**
 * One round of checks. Returns { alerts, problems }: what is new, and what could not be checked.
 * An unanswered question is always reported, so silence never looks like safety.
 */
export async function pass(dir, { exposedAddresses, files = sensitiveFiles() } = {}) {
  const config = loadConfig(dir);
  const stateFile = path.join(dir, 'state.json');
  if (!fs.existsSync(stateFile)) throw new Error(`${stateFile} is missing, so the guard cannot tell what changed. If you did not delete it, someone else did.`);
  const state = readJson(stateFile);
  const accepted = loadAccepted(dir);
  const { rules, problem } = await loadRules(dir, config);
  const problems = problem ? [problem] : [];

  const ollama = await lookAtOllama(config.ollama);
  if (!ollama.models) problems.push('Ollama did not answer, so its models were not checked.');
  const { files: hashes, unreadable } = lookAtFiles([...files, ...config.watchFiles]);
  for (const file of unreadable) problems.push(`No permission to read ${clean(file)}, so changes to it will be missed.`);

  // The first look is what later ones are compared with.
  const learned = [];
  if (!state.models && ollama.models) {
    state.models = Object.fromEntries(Object.entries(ollama.models).map(([name, m]) => [name, m.digest]));
    learned.push(...Object.keys(state.models));
  }
  for (const [file, hash] of Object.entries(hashes)) if (!Object.hasOwn(state.files, file)) state.files[file] = hash;

  const found = checkServer(
    { ...ollama, files: hashes, exposed: await findExposed(config.ollama, exposedAddresses) },
    { models: state.models || {}, files: state.files },
    rules,
    accepted
  );

  const keyFile = readJson(path.join(dir, 'guard-key.json'));
  let watching = false;
  if (config.gateData) {
    const memory = { agents: new Map(state.agents), strangers: state.strangers };
    try {
      const { mark, changed, stuck } = readRecord(path.join(config.gateData, 'evidence', 'log.jsonl'), state.mark, (lines) =>
        found.push(...checkEntries(lines, memory, rules, { adminAgents: config.adminAgents, accepted, self: keyFile.did }))
      );
      if (changed) found.push({ code: 'record-changed', subject: 'evidence/log.jsonl', key: `record-changed|${new Date().toISOString()}` });
      if (stuck) problems.push("The gate's record has a line too long to read, so agents are not being watched from there on. Someone may have changed the file.");
      watching = !stuck;
      Object.assign(state, { mark, agents: [...memory.agents] });
    } catch (err) {
      problems.push(
        err.code === 'ENOENT' && !state.mark
          ? "The gate has no record yet, so agents are not being watched. Check that it runs with EVIDENCE=1."
          : `The gate's record could not be read (${clean(err.code || err.message)}), so agents are not being watched.`
      );
    }
  } else {
    problems.push('No gate is set up here, so agents are not being watched. Only this computer is.');
  }

  const alerts = [];
  for (const f of found) {
    if (accepted.has(f.key) || Object.hasOwn(state.raised, f.key)) continue;
    state.raised[f.key] = { at: Date.now() };
    alerts.push({ number: state.next++, time: new Date().toISOString(), severity: ALERTS[f.code][0], ...f });
  }

  // Holds, only if the owner switched them on. The limit is for the case that the guard itself is fooled.
  state.holds = state.holds.filter((t) => Date.now() - t < 3_600_000);
  state.waiting ??= [];
  const notes = [];
  const key = await loadKeyFile(keyFile);
  const tryHold = async (did) => {
    if (state.holds.length >= HOLDS_PER_HOUR) return { done: true, text: `NOT on hold: the guard may hold only ${HOLDS_PER_HOUR} agents an hour. Look at this yourself.` };
    const result = await askForHold(key, config, did);
    if (result.held) state.holds.push(Date.now());
    return result;
  };
  if (!config.hold) state.waiting = [];
  for (const w of state.waiting.splice(0)) {
    const result = await tryHold(w.did);
    if (result.done) notes.push(`Alert ${w.number}: ${result.text}`);
    else if (Date.now() - w.since < 3_600_000) state.waiting.push(w);
    else notes.push(`Alert ${w.number}: gave up asking the gate for a hold.`);
  }
  const asked = new Map();
  for (const a of alerts.filter((x) => HOLDS.includes(x.code))) {
    if (!config.hold) a.hold = 'Nothing was blocked. The guard is only watching.';
    else if (!isDid(a.subject)) a.hold = 'NOT on hold: this agent has no ACPAR identifier.';
    else if (config.neverHold.includes(a.subject)) a.hold = 'NOT on hold: you listed this agent in "neverHold".';
    else {
      if (!asked.has(a.subject)) asked.set(a.subject, await tryHold(a.subject));
      const result = asked.get(a.subject);
      a.hold = result.text;
      if (!result.done && !state.waiting.some((w) => w.did === a.subject)) state.waiting.push({ did: a.subject, number: a.number, since: Date.now() });
    }
  }

  // One request covers everything found in this look. It is kept until the gate answers.
  const worst = alerts.find((a) => YELLOWS.includes(a.code));
  if (!config.yellow) state.yellow = null;
  else if (worst) state.yellow = { number: worst.number, code: worst.code, since: Date.now() };
  if (state.yellow) {
    const note = await askForYellow(key, config, state.yellow);
    if (note) notes.push(note);
    else if (Date.now() - state.yellow.since < DAY) problems.push('The gate did not take the yellow alert. Trying again.');
    else notes.push(`Alert ${state.yellow.number}: gave up asking the gate for yellow alert.`);
    if (note || Date.now() - state.yellow.since >= DAY) state.yellow = null;
  }

  // The gate tells the owner about its own holds, so those are not sent twice.
  state.unsent = config.phone ? [...(state.unsent || []), ...alerts.filter((a) => a.code !== 'gate-hold').map(({ number, code, subject }) => ({ number, code, subject, since: Date.now() }))] : [];
  if (state.unsent.length > MAX_UNSENT) {
    // The first ones say how it began.
    notes.push(`${state.unsent.length - MAX_UNSENT} alert(s) were not sent to your phone, because too many are waiting. "alerts" lists them all.`);
    state.unsent.length = MAX_UNSENT;
  }
  while (state.unsent.length) {
    const next = state.unsent[0];
    const { later, note } = await tellPhone(key, config, next);
    if (later && Date.now() - next.since < DAY) {
      problems.push('The gate did not take an alert for your phone. Trying again.');
      break;
    }
    if (later) notes.push(`Alert ${next.number}: gave up sending it to your phone.`);
    if (note) notes.push(note);
    state.unsent.shift();
  }

  // Dated alerts can be forgotten after a few days. The others are needed to stay quiet.
  for (const [k, r] of Object.entries(state.raised)) {
    if (/\|\d{4}-\d\d-\d\d$/.test(k) && Date.now() - r.at > 3 * DAY) delete state.raised[k];
  }
  // Alerts are written down first. If the power fails in between, one may appear twice but none is lost.
  if (alerts.length) fs.appendFileSync(path.join(dir, 'alerts.jsonl'), alerts.map((a) => `${JSON.stringify(a)}\n`).join(''), { mode: 0o600 });
  writeJson(stateFile, state);
  notes.push(...(await renewBadges(dir, config, key, watching && Boolean(ollama.models))));
  return { alerts, problems, notes, learned, config };
}

/** Asks the owner's own model about a few alerts. Never asks a model that is itself under suspicion. */
export async function opinions(dir, alerts, config) {
  const out = new Set();
  if (!config.opinionFrom) return out;
  const suspect = readAlerts(dir).some((a) => !a.accepted && ['planted-model', 'model-changed', 'model-new', 'cloud-model'].includes(a.code) && a.subject === config.opinionFrom);
  if (suspect) return out;
  const useful = alerts.filter((a) => ['model-new', 'model-changed'].includes(a.code)).slice(0, 5);
  for (const a of useful) {
    if (await looksBad({ ollama: config.ollama, model: config.opinionFrom, code: a.code, subject: a.subject })) out.add(a.number);
  }
  return out;
}

export function describe(alert, alsoSuspicious) {
  const [, title, advice] = ALERTS[alert.code];
  return [
    `[${alert.severity.toUpperCase()}] ${alert.number}. ${title}: ${clean(alert.subject)}`,
    `    ${advice}`,
    ...(alert.hold ? [`    ${alert.hold}`] : []),
    ...(alsoSuspicious ? ['    Your AI model also finds this name suspicious. It can be wrong, but check this one first.'] : []),
  ].join('\n');
}
