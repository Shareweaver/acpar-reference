/**
 * The alert color of this one server: green, yellow or red.
 *
 * A color can only take things away from agents. It never lets anyone in, opens a path or stops
 * the owner. It is set by the owner, or raised to yellow by a guard that the owner chose.
 * Nobody else's server can change it, and it changes nobody else's.
 *
 *   yellow   fewer requests a minute, a person's OK for anything that changes models, nobody new
 *   red      also closes everything except the usual paths for using models
 *
 * A color ends by itself: red steps down to yellow after 24 hours, and yellow to green after 72.
 */

import fs from 'node:fs';
import path from 'node:path';

export const COLORS = ['green', 'yellow', 'red'];
export const HOURS = { yellow: 72, red: 24 };
const MAX_HOURS = 720;
const HOUR = 3600;

export const rank = (color) => COLORS.indexOf(color);
const now = () => Math.floor(Date.now() / 1000);
const fileIn = (dir) => path.join(dir, 'alert-color.json');

/** Returns { color, by, reason, at, until }. A file that cannot be read counts as red, until the owner sets a color again. */
export function readColor(dir) {
  let saved;
  try {
    saved = JSON.parse(fs.readFileSync(fileIn(dir), 'utf8'));
    if (rank(saved.color) < 0 || !(saved.color === 'green' || Number.isSafeInteger(saved.until))) throw new Error('damaged');
  } catch (err) {
    if (err.code === 'ENOENT') return { color: 'green', by: 'owner', reason: '', until: null };
    return { color: 'red', by: 'gate', reason: 'unreadable', until: null };
  }
  if (saved.color === 'red' && saved.until <= now()) saved = { ...saved, color: 'yellow', by: 'time', reason: '', until: saved.until + HOURS.yellow * HOUR };
  if (saved.color === 'yellow' && saved.until <= now()) saved = { ...saved, color: 'green', by: 'time', reason: '', until: null };
  return saved;
}

/** One line for the command line tools. */
export function describeColor({ color, by, reason, until }) {
  if (reason === 'unreadable') return 'RED: the file with the color cannot be read. Set the color again.';
  if (color === 'green') return 'Green: your normal settings apply.';
  const who = by === 'owner' ? 'you' : by === 'time' ? 'the step down from red' : `your guard (${JSON.stringify(reason)})`;
  const next = color === 'red' ? 'then yellow' : 'then green';
  return `${color.toUpperCase()} until ${new Date(until * 1000).toISOString().slice(0, 16).replace('T', ' ')} UTC, ${next}. Set by ${who}.`;
}

/** `by` is "owner" or the guard's identifier. `reason` is a fixed word. */
export function setColor(dir, color, { by = 'owner', reason = '', hours = HOURS[color] } = {}) {
  if (rank(color) < 0) throw new Error(`The color must be ${COLORS.join(', ')}.`);
  if (color !== 'green' && !(hours >= 1 && hours <= MAX_HOURS)) throw new Error(`Choose 1 to ${MAX_HOURS} hours.`);
  const entry = { color, by, reason, at: now(), until: color === 'green' ? null : now() + Math.round(hours * HOUR) };
  // Written beside the old file and then swapped, so nobody reads half of it.
  const fresh = `${fileIn(dir)}.${process.pid}.new`;
  fs.writeFileSync(fresh, `${JSON.stringify(entry)}\n`, { mode: 0o600 });
  fs.renameSync(fresh, fileIn(dir));
  return entry;
}
