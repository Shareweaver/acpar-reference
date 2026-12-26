/**
 * The gate's immune response: notice, hold, tell the owner.
 *
 * Holding an agent means this gate stops answering it and cuts its open answers. Nothing is
 * ever sent to the agent's own computer. Three things can place a hold:
 *
 *   the owner      with the command line tool. Lasts until the owner releases it
 *   the gate       after an agent's own signed requests break the rules several times.
 *                  A stranger cannot cause this, because every strike needs the agent's signature.
 *                  Lasts until the owner releases it
 *   other agents   an owner-chosen guard, or enough owner-chosen reporters. This is opinion, not
 *                  proof, so it lasts 24 hours, is capped per hour, and never applies to
 *                  mandate issuers, guards or agents the owner trusts
 *
 * Every hold and release is one line in blocks.jsonl. The last line about an agent decides.
 */

import fs from 'node:fs';
import { AcparError, checkStatement, isDid } from '../acpar/core.js';
import { REASONS } from '../acpar/warnings.js';
import { appendLine } from './store.js';

export const EVERYONE = '*';
const HOUR = 3600;
const DAY = 24 * HOUR;
const STRIKES = 3;
const REPORT_HOLDS_PER_HOUR = 3;
const REPORT_FIELDS = ['type', 'did', 'aud', 'iat', 'nonce', 'about', 'reason'];

const refuse = (code, message) => {
  throw Object.assign(new AcparError(message), { code });
};
const now = () => Math.floor(Date.now() / 1000);

/** Reads blocks.jsonl. A damaged line throws, because skipping it could let a held agent back in. */
export function readHolds(file) {
  if (!fs.existsSync(file)) return [];
  const text = fs.readFileSync(file, 'utf8');
  return text
    .slice(0, text.lastIndexOf('\n') + 1)
    .split('\n')
    .slice(0, -1)
    .map((line) => {
      const e = JSON.parse(line);
      if (typeof e?.about !== 'string' || !['hold', 'release', 'trust'].includes(e.action)) throw new Error(`Damaged line in ${file}`);
      return e;
    });
}

export const holdIsActive = (entry) => entry?.action === 'hold' && (entry.until === null || entry.until > now());

/** Used by the owner's command line tool. The gate notices within a second. */
export function ownerDecides(file, action, about, reason = 'owner') {
  appendLine(file, JSON.stringify({ about, action, reason, by: 'owner', at: now(), until: null }));
}

/**
 * reporters:    agents whose reports count together. `reportsNeeded` of them must agree (at least 2)
 * guards:       the owner's own watchers. One report from a guard is enough
 * exempt:       identifiers that reports can never hold, such as mandate issuers
 * maxPerMinute: signed requests one agent may make per minute (0: no limit)
 * strikes:      true to hold an agent after repeated rule-breaking
 * onHold:       called with every hold this gate places by itself
 */
export function openImmune({ file, reporters = [], guards = [], reportsNeeded, exempt = [], maxPerMinute = 0, strikes = false, onHold = () => {}, onAlert = () => {} }) {
  const needed = reportsNeeded ?? Math.max(2, Math.floor(reporters.length / 2) + 1);
  if (!Number.isInteger(needed) || needed < 2) throw new Error('REPORTS_NEEDED must be 2 or more, so one agent alone cannot shut out another.');
  if (!Number.isInteger(maxPerMinute) || maxPerMinute < 0) throw new Error('MAX_PER_MINUTE must be a whole number.');
  const untouchable = new Set([...guards, ...exempt]);
  fs.closeSync(fs.openSync(file, 'a', 0o600));

  let latest = new Map();
  let linesRead = 0;
  let version = '';
  const unsaved = new Map(); // holds the disk refused, kept here and tried again every second
  const open = new Map(); // response -> everyone it depends on
  const struck = new Map(); // did -> Map(what it did -> when)
  const reported = new Map(); // did -> Map(reporter -> when)
  const used = new Map(); // did -> { minute, count }
  const recentHolds = new Map(); // source -> times

  function refresh() {
    const { size, mtimeMs } = fs.statSync(file);
    if (version === `${size}/${mtimeMs}`) return;
    const lines = readHolds(file);
    latest = new Map(lines.map((e) => [e.about, e]));
    for (const e of lines.slice(linesRead)) {
      unsaved.delete(e.about); // A newer decision is on disk.
      if (e.action === 'hold') continue;
      struck.delete(e.about); // The owner has looked at it, so it starts again from zero.
      reported.delete(e.about);
    }
    for (const [about, entry] of unsaved) latest.set(about, entry);
    linesRead = lines.length;
    version = `${size}/${mtimeMs}`;
  }
  refresh();

  /** Returns why `id` is held, or null. */
  function held(id) {
    refresh();
    if (holdIsActive(latest.get(EVERYONE))) return 'The owner has stopped all agents.';
    const e = latest.get(id);
    if (!holdIsActive(e)) return null;
    return e.until === null ? 'This agent is on hold until the owner releases it.' : 'This agent is on hold for up to 24 hours.';
  }

  function cut(id) {
    for (const [res, ids] of open) if (id === EVERYONE || ids.includes(id)) res.destroy();
  }

  function sweep() {
    for (const [res, ids] of open) if (ids.some(held)) res.destroy();
  }

  function hold(about, { by, reason, until }) {
    const entry = { about, action: 'hold', reason, by, at: now(), until };
    latest.set(about, entry);
    unsaved.set(about, entry); // So it holds even if the disk is full.
    cut(about);
    struck.delete(about);
    reported.delete(about);
    save();
    onHold(entry);
  }

  function save() {
    for (const [about, entry] of unsaved) {
      try {
        appendLine(file, JSON.stringify(entry));
        unsaved.delete(about);
      } catch (err) {
        console.error(JSON.stringify({ event: 'hold_not_saved', about, error: String(err) }));
      }
    }
  }

  const trusted = (id) => latest.get(id)?.action === 'trust';

  /**
   * `detail` tells different tries apart. Repeating the same one counts once an hour. The hold's
   * reason holds only `code`: the detail was chosen by the agent and could carry instructions.
   */
  function strike(id, code, detail) {
    if (!strikes || !isDid(id) || exempt.includes(id) || trusted(id) || held(id)) return;
    const mine = struck.get(id) || new Map();
    for (const [k, at] of mine) if (at < now() - HOUR) mine.delete(k);
    mine.set(`${code} ${detail}`, now());
    struck.set(id, mine);
    if (mine.size >= STRIKES) hold(id, { by: 'gate', reason: [...new Set([...mine.keys()].map((k) => k.split(' ')[0]))].join(', '), until: null });
  }

  /** Counts one request. Returns false if this agent is over its limit. */
  function withinLimit(id) {
    const minute = Math.floor(now() / 60);
    const mine = used.get(id);
    if (mine?.minute !== minute) {
      if (used.size > 10_000) used.clear();
      used.set(id, { minute, count: 1 });
      return true;
    }
    return ++mine.count <= maxPerMinute || !maxPerMinute;
  }
  const countThisMinute = (id) => (used.get(id)?.minute === Math.floor(now() / 60) ? used.get(id).count : 0);

  function mayHoldNow(source) {
    const times = (recentHolds.get(source) || []).filter((t) => t > now() - HOUR);
    recentHolds.set(source, times);
    if (times.length >= REPORT_HOLDS_PER_HOUR) return false;
    times.push(now());
    return true;
  }

  /**
   * One signed report about another agent. There is no free text: it could carry instructions.
   * Resolves to on-hold, already-on-hold, noted (not enough reporters yet), protected (only the
   * owner may hold this one) or limit-reached. In the last three cases nothing was stopped.
   */
  async function report(signed, { audiences, claimNonce, onReport = async () => {} }) {
    const p = await checkStatement(signed, { type: 'report', audiences });
    if (Object.keys(p).length !== REPORT_FIELDS.length || !REPORT_FIELDS.every((f) => f in p)) refuse('invalid-report', 'The report has missing or unknown fields.');
    const guard = guards.includes(p.did);
    if (!guard && !reporters.includes(p.did)) refuse('not-a-reporter', 'The owner has not chosen this agent as a reporter.');
    if (held(p.did)) refuse('reporter-on-hold', 'An agent on hold cannot report others.');
    if (!isDid(p.about) || p.about === p.did || !REASONS.includes(p.reason)) refuse('invalid-report', 'Invalid report.');
    if (!withinLimit(p.did)) refuse('too-many', 'Too many requests this minute.');
    if (!(await claimNonce(`${p.did}|${p.nonce}`, p.iat + 121, p.iat))) refuse('already-used', 'This report was already used.');
    await onReport({ reporter: p.did, about: p.about, reason: p.reason, statement: signed });
    const alert = (outcome) => {
      onAlert({ reporter: p.did, about: p.about, reason: p.reason, outcome });
      return outcome;
    };
    // Checked again here, because waiting for the lines above takes time.
    if (held(p.did)) refuse('reporter-on-hold', 'An agent on hold cannot report others.');
    if (held(p.about)) return alert('already-on-hold');
    if (untouchable.has(p.about) || trusted(p.about)) return alert('protected');
    if (!guard) {
      const mine = reported.get(p.about) || new Map();
      for (const [k, at] of mine) if (at < now() - DAY) mine.delete(k);
      mine.set(p.did, now());
      if (reported.size > 10_000) reported.clear();
      reported.set(p.about, mine);
      // A reporter that was shut out since then no longer counts.
      if ([...mine.keys()].filter((k) => !held(k)).length < needed) return alert('noted');
    }
    const source = guard ? p.did : 'reporters';
    if (!mayHoldNow(source)) return alert('limit-reached');
    hold(p.about, { by: source, reason: p.reason, until: now() + DAY });
    return 'on-hold';
  }

  let broken = false;
  setInterval(() => {
    try {
      refresh();
      if (unsaved.size) save();
      sweep();
      broken = false;
    } catch (err) {
      // The list cannot be read, so nobody can be shown to be allowed.
      cut(EVERYONE);
      if (!broken) console.error(JSON.stringify({ event: 'holds_unreadable', error: String(err) }));
      broken = true;
    }
  }, 1000).unref();

  return {
    held,
    strike,
    withinLimit,
    countThisMinute,
    report,
    cut,
    /** Remembers an answer in progress, so it can be cut. */
    track(res, ids) {
      if (res.destroyed) return; // The caller left already, so 'close' will not come again.
      open.set(res, ids);
      res.on('close', () => open.delete(res));
    },
  };
}
