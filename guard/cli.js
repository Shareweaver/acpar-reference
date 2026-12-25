#!/usr/bin/env node
/** Command line for the guard. Run without arguments for help. */

import fs from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { loadKeyFile } from '../acpar/core.js';
import { clean } from './detect.js';
import { accept, describe, loadConfig, loadRules, opinions, pass, readAlerts, setup, writeJson } from './guard.js';
import { BUILT_IN, compareRules, fetchRules, openRules, signRules } from './rules.js';

const HELP = `Usage: node guard/cli.js <command> [--dir guard-data]

  setup    [--gate-data ../data] [--gate-address https://ai.example.com] [--ollama http://127.0.0.1:11434]
                             make the guard's own key and settings, and remember how things are now
  check                      look once and tell you what is new
  watch    [--seconds 60]    keep looking until you press Ctrl+C. Stopping it is always immediate
  alerts   [--all]           list alerts you have not accepted yet
  ok       <number>          "that was me": accept an alert and learn from it
  rules                      show which rules are in use
  rules show    <file or https address>     check a signed update and show what it would change
  rules install <file or https address>     the same, then install it if you add --yes
  rules undo                 go back to the rules before the last update
  rules sign --key K --in rules.json --out signed.json      for whoever publishes rules
`;

const { positionals, values: o } = parseArgs({
  allowPositionals: true,
  options: {
    ...Object.fromEntries(['dir', 'gate-data', 'gate-address', 'gate', 'ollama', 'seconds', 'key', 'in', 'out'].map((n) => [n, { type: 'string' }])),
    all: { type: 'boolean' },
    yes: { type: 'boolean' },
  },
});
const [command, first, second] = positionals;
const dir = path.resolve(o.dir || process.env.GUARD_DIR || 'guard-data');
const installed = path.join(dir, 'rules-installed.json');
const previous = path.join(dir, 'rules-previous.json');

/** Two guards writing the same files would lose alerts. */
function lock() {
  const file = path.join(dir, 'running');
  try {
    process.kill(Number(fs.readFileSync(file, 'utf8')), 0);
    throw new Error('The guard is already running here. Use "alerts" to see what it found.');
  } catch (err) {
    if (err.code !== 'ENOENT' && err.code !== 'ESRCH') throw err;
  }
  fs.writeFileSync(file, String(process.pid), { mode: 0o600 });
  process.on('exit', () => fs.rmSync(file, { force: true }));
}

async function look() {
  const result = await pass(dir);
  const guesses = await opinions(dir, result.alerts, result.config);
  if (result.learned.length) console.log(`Remembered ${result.learned.length} model(s) as yours: ${result.learned.map((n) => clean(n)).join(', ')}\nIf one of them is not yours, say so now: the guard will not mention it again.\n`);
  for (const a of result.alerts) console.log(`${describe(a, guesses.has(a.number))}\n`);
  for (const n of result.notes) console.log(n);
  return result;
}

const commands = {
  async setup() {
    const did = await setup(dir, {
      ...(o.ollama ? { ollama: o.ollama } : {}),
      ...(o.gate ? { gate: o.gate } : {}),
      ...(o['gate-address'] ? { gateAddress: o['gate-address'] } : {}),
      ...(o['gate-data'] ? { gateData: path.resolve(o['gate-data']) } : {}),
    });
    console.log(`The guard is set up in ${dir}\nIts identifier: ${did}\n\nIt only watches for now. Settings are in config.json.\n`);
    await commands.check();
  },
  async check() {
    lock();
    const { alerts, problems } = await look();
    if (!alerts.length) console.log('Nothing new was found by these checks.');
    if (problems.length) console.log(`\nNot checked:\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  },
  async watch() {
    const seconds = Number(o.seconds || 60);
    if (!(seconds >= 5 && seconds <= 3600)) throw new Error('--seconds must be 5 to 3600.');
    loadConfig(dir);
    lock();
    // No clean-up and no questions: the owner can always stop the guard at once.
    for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(0));
    console.log(`Watching every ${seconds} seconds. Press Ctrl+C to stop.\n`);
    let before = '';
    for (;;) {
      const { problems } = await look();
      if (problems.join() !== before) {
        console.log(problems.length ? `Not checked:\n${problems.map((p) => `  - ${p}`).join('\n')}\n` : 'Everything can be checked again.\n');
        before = problems.join();
      }
      await new Promise((r) => setTimeout(r, seconds * 1000));
    }
  },
  async alerts() {
    loadConfig(dir);
    const list = readAlerts(dir).filter((a) => o.all || !a.accepted);
    for (const a of list) console.log(`${a.time.slice(0, 16).replace('T', ' ')} UTC${a.accepted ? '  (accepted)' : ''}\n${describe(a)}\n`);
    if (!list.length) console.log('No open alerts.');
  },
  async ok() {
    if (!/^\d+$/.test(first || '')) throw new Error('Say which alert, for example: ok 3');
    const a = accept(dir, Number(first));
    console.log(`Accepted alert ${a.number}. You will hear about it again only if something changes.`);
  },
  async rules() {
    if (first === 'sign') {
      const signed = await signRules(await loadKeyFile(JSON.parse(fs.readFileSync(o.key, 'utf8'))), JSON.parse(fs.readFileSync(o.in, 'utf8')));
      fs.writeFileSync(o.out, JSON.stringify(signed, null, 2));
      return console.log(`Signed version ${signed.payload.rules.version}.`);
    }
    const config = loadConfig(dir);
    const { rules, problem } = await loadRules(dir, config);
    if (!first) return console.log(`${problem ? `${problem}\n` : ''}Rules version ${rules.version}${rules === BUILT_IN ? ', built in' : `, signed by ${config.rulesFrom}`}.`);
    if (first === 'undo') {
      if (!fs.existsSync(installed)) return console.log('No update is installed.');
      if (fs.existsSync(previous)) fs.renameSync(previous, installed);
      else fs.rmSync(installed);
      return console.log(`Undone. Now using version ${(await loadRules(dir, config)).rules.version}.`);
    }
    if (!['show', 'install'].includes(first) || !second) throw new Error('Use "rules show", "rules install" or "rules undo".');
    const signed = await fetchRules(second);
    const next = await openRules(signed, config.rulesFrom);
    if (next.version <= rules.version) throw new Error(`That is version ${next.version}, and you already have ${rules.version}.`);
    const changes = compareRules(rules, next);
    console.log(`Version ${rules.version} -> ${next.version}. The signature is valid. It would change:\n${changes.join('\n') || '  nothing'}\n`);
    if (first === 'show') return undefined;
    if (!o.yes) return console.log('Nothing was installed. Add --yes if you agree.');
    if (fs.existsSync(installed)) fs.copyFileSync(installed, previous);
    writeJson(installed, signed);
    return console.log('Installed. "rules undo" goes back.');
  },
};

if (!command || !Object.hasOwn(commands, command)) {
  console.log(HELP);
  process.exitCode = command ? 1 : 0;
} else {
  commands[command]().catch((err) => {
    console.error(clean(err.message, 400));
    process.exitCode = 1;
  });
}
