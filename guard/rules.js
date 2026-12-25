/**
 * The guard's rules, and signed updates to them.
 *
 * Rules are plain data: words to look for and limits. They cannot contain code, patterns,
 * file names or addresses. They cannot switch on holds, change who is trusted, make a hold
 * easier to trigger than the built-in rules do, or put an agent on hold for a new word.
 * Nothing is ever downloaded or installed unless the owner asks for it.
 */

import fs from 'node:fs';
import { AcparError, isDid, publicKeyFromDid, signPayload, verifySignature } from '../acpar/core.js';

const MODEL_PATHS = ['/api/chat', '/api/generate', '/api/embed', '/api/embeddings', '/api/tags', '/api/show', '/api/ps', '/api/version', '/v1/chat/completions', '/v1/completions', '/v1/responses', '/v1/embeddings', '/v1/models', '/v1/messages'];
const MAX_BYTES = 200_000;

export const BUILT_IN = checkRules(JSON.parse(fs.readFileSync(new URL('./rules.json', import.meta.url), 'utf8')));

function fail(message) {
  throw new AcparError(message);
}

/** Refuses anything that is not exactly the expected shape. The number ranges stop an update from disabling a limit. */
export function checkRules(rules) {
  const words = ['nameContains', 'nameHosts', 'nameAliases', 'probePaths'];
  const limits = {
    version: [1, 1_000_000],
    alertPerMinute: [5, 1000],
    holdPerMinute: [300, 5000],
    refusalsPerTenMinutes: [10, 5000],
    timesUsual: [2, 100],
  };
  if (!rules || typeof rules !== 'object' || Array.isArray(rules)) fail('Not a rules file.');
  const known = [...words, ...Object.keys(limits), 'minOllama'];
  const extra = Object.keys(rules).find((k) => !known.includes(k));
  if (extra) fail(`Unknown rule "${extra.slice(0, 40).replace(/[^\w-]/g, '?')}".`);
  for (const name of words) {
    const list = rules[name];
    // Three characters at least, so that one rule cannot match almost everything.
    if (!Array.isArray(list) || list.length > 1000 || !list.every((w) => typeof w === 'string' && /^[a-z0-9._:/-]{3,100}$/.test(w))) {
      fail(`"${name}" is not a valid list.`);
    }
  }
  for (const [name, [min, max]] of Object.entries(limits)) {
    if (!Number.isSafeInteger(rules[name]) || rules[name] < min || rules[name] > max) fail(`"${name}" must be ${min} to ${max}.`);
  }
  const normal = rules.probePaths.find((w) => MODEL_PATHS.some((p) => `${p}/`.includes(w)));
  if (normal) fail(`"${normal}" is part of a normal request, so it cannot be a warning sign.`);
  if (rules.holdPerMinute < rules.alertPerMinute) fail('The hold limit cannot be below the alert limit.');
  if (typeof rules.minOllama !== 'string' || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(rules.minOllama)) fail('"minOllama" is not a version.');
  return rules;
}

/** For whoever publishes rules. */
export async function signRules(key, rules) {
  return signPayload(key, { type: 'guard-rules', did: key.did, iat: Math.floor(Date.now() / 1000), rules: checkRules(rules) });
}

/** Returns the rules if `publisher` signed them. */
export async function openRules(signed, publisher) {
  if (!isDid(publisher)) fail('Set "rulesFrom" in config.json to the identifier of the publisher you trust.');
  const p = signed?.payload;
  if (p?.type !== 'guard-rules' || p.did !== publisher) fail('These rules are not from the publisher you trust.');
  if (!(await verifySignature(publicKeyFromDid(publisher), signed))) fail('The signature on these rules is not valid.');
  return checkRules(p.rules);
}

/** Loads a rules file from disk, or from an https address the owner typed. */
export async function fetchRules(source) {
  if (!/^https?:/i.test(source)) {
    if (fs.statSync(source).size > MAX_BYTES) fail('That file is too large.');
    return JSON.parse(fs.readFileSync(source, 'utf8'));
  }
  if (!/^https:/i.test(source)) fail('Use an https address.');
  const res = await fetch(source, { signal: AbortSignal.timeout(10_000), redirect: 'manual' });
  if (!res.ok) fail(`The address answered with ${res.status}.`);
  let size = 0;
  const chunks = [];
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > MAX_BYTES) fail('That file is too large.');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

function isOlder(a, b) {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number));
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] < y[i];
}

/** Every difference in plain words, marking the ones that make the guard less strict. */
export function compareRules(from, to) {
  const lines = [];
  for (const [name, now] of Object.entries(from)) {
    const next = to[name];
    if (Array.isArray(now)) {
      for (const w of next.filter((x) => !now.includes(x))) lines.push(`+ ${name}: ${w}${name === 'probePaths' ? '   ALERTS ONLY, never a hold' : ''}`);
      for (const w of now.filter((x) => !next.includes(x))) lines.push(`- ${name}: ${w}   LESS STRICT`);
    } else if (now !== next && name !== 'version') {
      const weaker = name === 'minOllama' ? isOlder(next, now) : next > now;
      lines.push(`  ${name}: ${now} -> ${next}${weaker ? '   LESS STRICT' : ''}`);
    }
  }
  return lines;
}

export { isOlder };
