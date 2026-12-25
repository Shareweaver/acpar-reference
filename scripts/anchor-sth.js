#!/usr/bin/env node
/**
 * Independent witness. Run this somewhere the registry operator does not control.
 *
 * It re-audits the whole public log, compares it with the tree head saved last time,
 * and stamps the new one with OpenTimestamps. It fails loudly if history was rewritten.
 *
 * If WITNESS_KEY_FILE names a key file, it also signs what it saw into proofs/witness.json.
 *
 *   ACPAR_REGISTRY_URL=https://openweightsource.com node scripts/anchor-sth.js
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalize, sha256 } from '../acpar/core.js';
import { stamp } from '../acpar/ots.js';

const registry = process.env.ACPAR_REGISTRY_URL || 'https://openweightsource.com';
const dir = path.resolve(process.env.PROOFS_DIR || './proofs');
const state = path.join(dir, 'audit.json');
const headFile = path.join(dir, 'tree-head.json');
const cli = fileURLToPath(new URL('../acpar/cli.js', import.meta.url));

fs.mkdirSync(dir, { recursive: true });
const keyFile = process.env.WITNESS_KEY_FILE;
const command = keyFile ? ['witness', '--key', keyFile, '--out', path.join(dir, 'witness.json')] : ['audit'];
execFileSync(process.execPath, [cli, ...command, '--registry', registry, '--state', state], { stdio: 'inherit' });

if (fs.existsSync(state)) {
  const text = canonicalize(JSON.parse(fs.readFileSync(state, 'utf8')).head);
  const done = fs.existsSync(`${headFile}.ots`) && fs.readFileSync(headFile, 'utf8') === text;
  if (done) {
    console.log('This tree head is already stamped.');
  } else {
    const result = await stamp(await sha256(text));
    if (!result) throw new Error('No OpenTimestamps calendar could be reached.');
    fs.writeFileSync(headFile, text);
    fs.writeFileSync(`${headFile}.ots`, result.ots);
    console.log(`Submitted to ${result.calendar}. Confirm later with: ots upgrade ${headFile}.ots`);
  }
}
