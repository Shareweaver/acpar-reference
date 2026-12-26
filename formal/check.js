/**
 * Runs the proof, then takes each protection away in turn and makes sure ProVerif finds the
 * attack. Without that second part, a proof could pass because the model was too weak to fail.
 *
 *   node formal/check.js      (needs ProVerif 2.05: opam install proverif)
 */

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const model = fs.readFileSync(new URL('request.pv', import.meta.url), 'utf8').replace(/\r\n/g, '\n');

/** Replaces text that must be there exactly once. */
function swap(text, from, to) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`Not found once in request.pv: ${from}`);
  return parts.join(to);
}

const check = 'if checksig(s, a, statement(request, a, me, method, path, hash(body), n)) then';
const input = 'in(net, (a: did, method: bitstring, path: bitstring, body: bitstring, n: nonce, s: bitstring));';
/** The gate checks the signature over what the agent claims in place of what really arrived. */
const trusts = (claim, type, signed, instead = claim) =>
  swap(swap(model, input, input.replace('s: bitstring', `s: bitstring, ${claim}: ${type}`)), check, check.replace(signed, instead));

const WEAKENED = {
  'the gate forgets which numbers it has used': swap(model, 'event(Claimed(a, aud, n, t)) && event(Claimed(a, aud, n, u)) ==> t = u.', 'event(Claimed(a, aud, n, t)) && event(Claimed(a, aud, n, u)) ==> t = t.'),
  'the gate does not check which server it was signed for': trusts('other', 'bitstring', ' me,', ' other,'),
  'the gate does not check the kind of statement': trusts('kind', 'bitstring', 'request'),
  'the gate believes the agent about the method': trusts('m2', 'bitstring', 'method'),
  'the gate believes the agent about the path': trusts('p2', 'bitstring', 'path'),
  'the gate believes the agent about the body': trusts('b2', 'bitstring', 'hash(body)'),
};

function run(text) {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-proof-')), 'model.pv');
  fs.writeFileSync(file, text);
  const out = execFileSync('proverif', [file], { encoding: 'utf8', timeout: 300_000 });
  const results = out.split('\n').filter((line) => line.startsWith('RESULT'));
  const reachable = results.find((r) => r.startsWith('RESULT not event(Accepted'));
  const authentic = results.find((r) => r.startsWith('RESULT inj-event(Accepted'));
  if (!reachable?.includes('is false') || !authentic) throw new Error(`The model did not run as expected:\n${results.join('\n')}`);
  return authentic;
}

let failed = 0;
const say = (ok, words) => {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${words}`);
  if (!ok) failed++;
};

say(run(model).includes('is true'), 'every request a gate accepts was signed exactly so by that agent, and is accepted once');
for (const [name, text] of Object.entries(WEAKENED)) {
  const result = run(text);
  say(!result.includes('is true.') && result.includes('is false'), `an attack is found when ${name}`);
}
process.exit(failed ? 1 : 0);
