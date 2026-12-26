/**
 * The guard's fixed checks. Everything here is plain comparison: no AI, no network, no files.
 *
 * Model names and request paths are written by strangers. They are only ever compared with
 * fixed words, and `clean` is applied before any of them is shown.
 */

import { BUILT_IN, isOlder } from './rules.js';

/** What each alert means and what to do. None of this text comes from outside. */
export const ALERTS = {
  exposed: ['high', 'Ollama answers on your network without a lock', 'Anyone who can reach this computer can use it and change its models. Set OLLAMA_HOST=127.0.0.1, restart Ollama, and let others in only through the gate.'],
  'old-ollama': ['high', 'This Ollama has a known security hole', 'Update Ollama from ollama.com.'],
  'planted-model': ['high', 'A model name looks like one left by an intruder', 'If you did not add it, treat this computer as broken into: take it off the internet and change the passwords and keys stored on it. Reinstalling is safest.'],
  'model-changed': ['high', 'A model is not the same as before', 'Expected if you just updated it. If not, delete it and download it again.'],
  'model-new': ['medium', 'A model appeared', 'Accept it if you added it. If not, someone else can reach your Ollama.'],
  'many-models': ['high', 'Many new models appeared at once', 'If you did not add them, someone else can reach your Ollama. Look at "ollama list".'],
  'model-gone': ['low', 'A model is gone', 'Expected if you deleted it.'],
  'cloud-model': ['medium', 'This model runs on someone else\'s computer', 'What you type to it leaves your machine. Remove it if you want everything private.'],
  'file-changed': ['high', 'A sensitive file changed', 'Intruders use this file to get back in. If you or an update did not change it, treat this computer as broken into.'],
  'record-changed': ['high', 'The gate\'s record of requests was cut or rewritten', 'The gate only ever adds to it. Someone may be hiding what they did.'],
  'agent-admin': ['high', 'An agent used a command that changes your models', 'If this agent should be able to, add it to "adminAgents". If not, set ALLOW_PATHS on the gate.'],
  'agent-flood': ['high', 'An agent is flooding your server', 'It is far above the limit. Remove it from the gate if you do not know why.'],
  'agent-snoop': ['high', 'An agent asked your server for passwords or keys', 'The gate refused, but an honest agent has no reason to ask. It may have been tricked or taken over.'],
  'agent-pushy': ['medium', 'An agent keeps asking for things you said no to', 'It may be hoping you tap yes by mistake. If you do not trust it, remove it from the gate.'],
  'agent-odd-path': ['medium', 'An agent asked for something unusual', 'Ask its owner why. Your evidence record shows the exact address it asked for.'],
  'gate-hold': ['medium', 'The gate put an agent on hold', 'See why with "node acpar/cli.js blocked". Only you can let it back in early, with "release".'],
  'agent-busy': ['medium', 'An agent is sending many requests', 'This may be normal for a busy app.'],
  'agent-unusual': ['medium', 'An agent is much busier than it usually is', 'Its key may have been stolen, or its owner may have started something new. Ask them.'],
  scan: ['low', 'Someone is scanning your server for secrets', 'The gate refused them. Common on the internet, but it means strangers have found you.'],
  refusals: ['medium', 'The gate is refusing a lot of requests', 'Someone may be trying to get in, or one of your own apps is set up wrong.'],
};

/** Only these alerts can put an agent on hold, always with the reason the gate knows as "abuse". */
export const HOLDS = ['agent-admin', 'agent-flood', 'agent-snoop'];

/** Only these can turn the server yellow. Things an ordinary update does, such as changing a model, are left out. */
export const YELLOWS = [...HOLDS, 'planted-model', 'many-models', 'file-changed', 'record-changed'];

export const ADMIN_PATH = /^\/api\/(pull|push|create|copy|delete|blobs)(\/|$)/;

/** Printable ASCII only, so a name cannot hide text, move the cursor or fake a line of ours. */
export const clean = (text, max = 120) => {
  const plain = String(text).replace(/[^\x20-\x7e]/g, '?');
  return plain.length > max ? `${plain.slice(0, max)}...` : plain;
};

/**
 * The path as the AI server will understand it, or null if it cannot be read. Servers decode
 * "/api/%70ull" to "/api/pull", so comparing the raw text would miss it.
 */
export function plainPath(raw) {
  let path = String(raw).split('?')[0];
  try {
    for (let i = 0; /%/.test(path); i++) {
      if (i === 5) return null;
      path = decodeURIComponent(path);
    }
  } catch {
    return null;
  }
  const parts = [];
  for (const part of path.replaceAll('\\', '/').split('/')) {
    if (part === '..') parts.pop();
    else if (part && part !== '.') parts.push(part);
  }
  return `/${parts.join('/')}`.toLowerCase();
}

const includesAny = (path, words) => words.some((w) => `${path}/`.includes(w));

function hidesPath(name) {
  return name.split(/[/:.]/).some((part) => {
    if (part.length < 8 || !/^[A-Za-z0-9_-]+$/.test(part)) return false;
    return /^\/(etc|proc|root|home|usr|var|opt|sys)\//.test(Buffer.from(part, 'base64url').toString('latin1'));
  });
}

/** Signs described by Rapid7 in November 2026, from thousands of exposed Ollama servers. */
export function looksPlanted(name, rules) {
  const low = name.toLowerCase();
  const last = low.split('/').at(-1);
  const host = low.includes('/') ? low.split('/')[0].split(':')[0] : '';
  return (
    rules.nameContains.some((w) => low.includes(w)) ||
    rules.nameHosts.some((h) => host === h || host.endsWith(`.${h}`)) ||
    rules.nameAliases.some((a) => last.startsWith(a)) ||
    /(^|[^0-9])(\d{1,3}[._-]){3}\d{1,3}([^0-9]|$)/.test(low) ||
    hidesPath(name)
  );
}

/**
 * Checks on the server itself. Each finding has a `key`. The owner accepts a key, and the
 * same thing is then never raised again, but any further change has a different key.
 */
export function checkServer(seen, known, rules, accepted) {
  const found = [];
  const add = (code, subject, version = '') => found.push({ code, subject, key: [code, subject, version].join('|') });

  for (const address of seen.exposed) add('exposed', address);
  if (seen.ollama && isOlder(seen.ollama, rules.minOllama)) add('old-ollama', seen.ollama, rules.minOllama);

  if (seen.models) {
    const codes = ['planted-model', 'model-changed', 'model-new'];
    const earlier = new Set([...accepted.keys()].map((k) => k.slice(0, k.lastIndexOf('|'))));
    const fresh = [];
    for (const [name, { digest, cloud }] of Object.entries(seen.models)) {
      if (cloud) add('cloud-model', name);
      const planted = !cloud && looksPlanted(name, rules);
      if (!planted && Object.hasOwn(known.models, name) && known.models[name] === digest) continue;
      const before = Object.hasOwn(known.models, name) || codes.some((c) => earlier.has(`${c}|${name}`));
      fresh.push([planted ? 'planted-model' : before ? 'model-changed' : 'model-new', name, digest]);
    }
    const open = fresh.filter(([, name, digest]) => !codes.some((c) => accepted.has([c, name, digest].join('|'))));
    // One alert for a flood, so that hundreds of planted models cannot bury everything else.
    if (open.length > 20) add('many-models', `${open.length} models`, new Date().toISOString().slice(0, 10));
    else for (const f of open) add(...f);
    for (const name of Object.keys(known.models)) if (!Object.hasOwn(seen.models, name)) add('model-gone', name);
  }
  for (const [file, hash] of Object.entries(seen.files)) {
    if (Object.hasOwn(known.files, file) && known.files[file] !== hash) add('file-changed', file, hash);
  }
  return found;
}

/**
 * Checks on what agents did, one line of the gate's record at a time. `memory` carries the
 * counts from one call to the next.
 *
 * An agent is only ever blamed for requests that it signed. The gate names a `signer` only after
 * checking the signature, so nobody can frame an agent by sending requests in its name.
 */
export function checkEntries(lines, memory, rules, { adminAgents = [], accepted = new Map(), self = '' } = {}) {
  const found = [];
  const add = (code, subject, time, value) =>
    found.push({ code, subject, value, key: [code, subject, new Date(time).toISOString().slice(0, 10)].join('|') });
  const { agents, strangers } = memory;

  for (const line of lines) {
    let e;
    try {
      e = JSON.parse(line);
    } catch {
      e = null;
    }
    const time = Date.parse(e?.time);
    if (!time) {
      add('record-changed', 'a line that the gate did not write', Date.now());
      continue;
    }
    if (e.type === 'hold' && e.by !== self && typeof e.about === 'string') add('gate-hold', e.about, time);
    const signer = e.type === 'decision' && typeof e.signer === 'string' ? e.signer : null;
    const path = plainPath(e.path || '');
    if (!signer && (e.type === 'refusals-not-kept' || (e.type === 'decision' && e.decision === 'BLOCK'))) {
      const slot = Math.floor(time / 600_000);
      if (strangers.slot !== slot) Object.assign(strangers, { slot, count: 0 });
      strangers.count += Number.isSafeInteger(e.count) ? e.count : 1;
      if (strangers.count > rules.refusalsPerTenMinutes) add('refusals', 'strangers', time);
      if (includesAny(`${path} ${String(e.path).toLowerCase()}`, rules.probePaths)) add('scan', 'strangers', time);
    }
    if (!signer) continue;

    const minute = Math.floor(time / 60_000);
    const hour = Math.floor(time / 3_600_000);
    const a = agents.get(signer) || { minute, inMinute: 0, hour, inHour: 0, over: 0, pushy: 0, hours: 0, peak: 0 };
    agents.delete(signer); // Put back at the end, so the first entry is always the longest unseen.
    agents.set(signer, a);
    const learned = accepted.get(`agent-unusual|${signer}`)?.value || 0;
    const limit = Math.max(a.peak, learned, 20) * rules.timesUsual;
    if (a.hour !== hour) {
      a.hours++;
      // An hour that raised an alert is not learned as normal unless the owner accepted it.
      if (a.hours <= 24 || a.inHour <= limit) a.peak = Math.max(a.peak, a.inHour);
      Object.assign(a, { hour, inHour: 0, over: 0, pushy: 0 });
    }
    if (a.minute !== minute) Object.assign(a, { minute, inMinute: 0 });
    if (e.decision === 'BLOCK') {
      // Carrying on for minutes after being told to slow down is not a busy app, it is a runaway.
      if (e.code === 'too-many' && ++a.over > rules.holdPerMinute) add('agent-flood', signer, time);
      if (['owner-said-no', 'asked-too-soon'].includes(e.code) && ++a.pushy >= 5) add('agent-pushy', signer, time);
      if (['path-not-open', 'outside-mandate'].includes(e.code)) {
        // Only words that came with the guard can lead to a hold. Words from an update can only alert.
        const known = rules.probePaths.filter((w) => BUILT_IN.probePaths.includes(w));
        if (path && includesAny(path, known)) add('agent-snoop', signer, time);
        else if (!path || includesAny(path, rules.probePaths)) add('agent-odd-path', signer, time);
      }
      continue;
    }
    a.inMinute++;
    a.inHour++;

    if (a.inMinute > rules.holdPerMinute) add('agent-flood', signer, time);
    else if (a.inMinute > rules.alertPerMinute) add('agent-busy', signer, time);
    if (a.hours > 24 && a.inHour > limit) add('agent-unusual', signer, time, a.inHour);
    // The gate writes `approval` when the owner said yes to this very request.
    if (!path) add('agent-odd-path', signer, time);
    else if (ADMIN_PATH.test(path) && !e.approval && !adminAgents.includes(signer)) add('agent-admin', signer, time);
  }
  while (agents.size > 5000) agents.delete(agents.keys().next().value);
  return [...new Map(found.map((f) => [f.key, f])).values()];
}
