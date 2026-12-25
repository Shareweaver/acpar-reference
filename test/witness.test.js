import assert from 'node:assert/strict';
import test from 'node:test';
import { auditLog, generateKeyFile, loadKeyFile, signStatement } from '../acpar/core.js';
import { createRegistry } from '../acpar/service.js';
import { checkWitness, signWitness } from '../acpar/witness.js';
import { fileStore } from '../sentry-node/store.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const AUD = 'https://registry.example';
const newKey = async () => loadKeyFile(await generateKeyFile());

test('a witness exposes a registry that shows different logs to different people', async () => {
  const [logKey, witness, a, b, c] = await Promise.all(Array.from({ length: 5 }, newKey));
  // One dishonest operator, one log key, two versions of the log.
  const logWith = async (keys) => {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-')), 'l.jsonl');
    const r = createRegistry({ store: await fileStore(file), logKey, audiences: [AUD] });
    const call = async (m, p, body) => (await r.handle(m, new URL(`${AUD}/api/acpar/${p}`), body)).body;
    for (const k of keys) {
      const fields = { name: 'n', operator: 'o', model: 'm', weights: `sha256:${'0'.repeat(64)}`, scope: [] };
      await call('POST', 'register', await signStatement(k, 'register', AUD, fields));
    }
    return { head: (await call('GET', 'ledger')).treeHead, entries: (await call('GET', 'entries')).entries };
  };
  const shownToWitness = await logWith([a, b]);
  const shownToYou = await logWith([a, c]);
  const signed = await signWitness(witness, AUD, shownToWitness.head);
  const seen = { ...(await checkWitness(signed, witness.did, AUD, logKey.publicKey)), name: 'w' };
  const audit = (log) => auditLog(log.entries, log.head, logKey.publicKey, null, [seen]);

  assert.equal((await audit(shownToWitness)).size, 2);
  await assert.rejects(audit(shownToYou), /SPLIT LOG/);
  await assert.rejects(audit(await logWith([a])), /SPLIT LOG/);
  await assert.rejects(checkWitness(signed, a.did, AUD, logKey.publicKey), /this witness/);
  await assert.rejects(checkWitness(signed, witness.did, 'https://other.example', logKey.publicKey), /different registry/);
  await assert.rejects(checkWitness(signed, witness.did, AUD, a.publicKey), /different key/);
  signed.payload.iat += 1;
  await assert.rejects(checkWitness(signed, witness.did, AUD, logKey.publicKey), /signature/);
});
