import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  auditLog, canonicalize, checkRequest, decodeProof, generateKeyFile, inclusionProof, leafHash, loadKeyFile,
  memoryNonceStore, merkleRoot, sha256Hex, signPayload, signRequest, signStatement, verifyInclusion,
} from '../acpar/core.js';
import { createGate } from '../acpar/gate.js';
import { buildOtsFile } from '../acpar/ots.js';
import { createRegistry } from '../acpar/service.js';
import { fileStore } from '../sentry-node/store.js';

const AUD = 'https://gate.example';
const newKey = async () => loadKeyFile(await generateKeyFile());
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'acpar-'));
const profile = { name: 'a', operator: 'o', model: 'm', weights: `sha256:${'0'.repeat(64)}`, scope: [] };
const expected = async (o = {}) => ({ audience: AUD, method: 'POST', path: '/v1?x=1', bodySha256: await sha256Hex('hi'), ...o });
const proofFor = (key) => signRequest(key, { url: `${AUD}/v1?x=1`, method: 'POST', body: 'hi' });
const open = () => ({ permit: () => true, claimNonce: memoryNonceStore({ startedAt: 0 }) });

async function registry() {
  const logKey = await newKey();
  const file = path.join(tmp(), 'ledger.jsonl');
  const r = createRegistry({ store: await fileStore(file, { claimNonce: memoryNonceStore({ startedAt: 0 }) }), logKey, audiences: [AUD] });
  const call = (method, p, body) => r.handle(method, new URL(`${AUD}/api/acpar/${p}`), body);
  return { r, call, logKey, file };
}

test('a correct proof passes once, and a replay is blocked', async () => {
  const key = await newKey();
  const proof = await proofFor(key);
  const opts = open();
  assert.equal((await checkRequest(proof, await expected(), opts)).did, key.did);
  await assert.rejects(checkRequest(proof, await expected(), opts), /already used/);
});

test('a proof is bound to the server, method, path, body and time', async () => {
  const proof = await proofFor(await newKey());
  const now = Math.floor(Date.now() / 1000);
  const cases = [
    [{ audience: 'https://evil.example' }, /different server/],
    [{ method: 'DELETE' }, /different method/],
    [{ path: '/admin' }, /different path/],
    [{ bodySha256: await sha256Hex('changed') }, /body was changed/],
    [{ now: now + 1000 }, /expired/],
    [{ now: now - 1000 }, /future/],
    [{ audience: undefined }, /must supply/],
  ];
  for (const [override, message] of cases) {
    await assert.rejects(checkRequest(proof, await expected(override), open()), message);
  }
});

test('knowing a public identifier is not enough', async () => {
  const [victim, attacker] = [await newKey(), await newKey()];
  const signed = decodeProof(await proofFor(attacker));
  signed.payload.did = victim.did;
  await assert.rejects(checkRequest(signed, await expected(), open()), /Signature/);
  for (const bad of [undefined, '', 'junk', victim.did, {}, { payload: null }, { payload: { did: victim.did } }]) {
    await assert.rejects(checkRequest(bad, await expected(), open()));
  }
});

test('a proof cannot be replayed across a restart, even if its clock ran fast', async () => {
  const now = Math.floor(Date.now() / 1000);
  const expiry = (iat) => iat + 121;
  assert.equal(await memoryNonceStore()('old', expiry(now)), false, 'dated before or at the restart');
  const store = memoryNonceStore({ startedAt: now - 60 });
  assert.equal(await store('ahead', expiry(now + 2)), true);
  assert.ok(Date.now() / 1000 >= now + 2, 'accepted only once its time has come');
  assert.equal(await memoryNonceStore()('ahead', expiry(now + 2)), false, 'refused after a restart');
});

test('strangers do not use up replay storage', async () => {
  let claims = 0;
  const opts = { permit: () => false, claimNonce: () => ++claims > 0 };
  await assert.rejects(checkRequest(await proofFor(await newKey()), await expected(), opts), /not permitted/);
  assert.equal(claims, 0);
});

test('registration needs the matching private key', async () => {
  const { call } = await registry();
  const [a, b] = [await newKey(), await newKey()];
  const forged = await signStatement({ ...a, did: b.did }, 'register', AUD, profile);
  assert.equal((await call('POST', 'register', forged)).status, 400);
  const good = await signStatement(a, 'register', AUD, profile);
  assert.equal((await call('POST', 'register', good)).status, 200);
  assert.equal((await call('POST', 'register', good)).status, 409);
  const elsewhere = await signStatement(b, 'register', 'https://other.example', profile);
  assert.equal((await call('POST', 'register', elsewhere)).status, 400);
});

test('only the key holder can revoke, and it is permanent', async () => {
  const { call } = await registry();
  const [a, b] = [await newKey(), await newKey()];
  await call('POST', 'register', await signStatement(a, 'register', AUD, profile));
  const verify = async (key) =>
    call('POST', 'verify', { proof: await proofFor(key), ...(await expected()) });
  assert.equal((await verify(a)).body.decision, 'ALLOW');
  assert.equal((await verify(b)).body.decision, 'BLOCK');
  assert.equal((await call('POST', 'verify', { did: a.did })).status, 403);
  assert.equal((await call('POST', 'revoke', await signStatement({ ...b, did: a.did }, 'revoke', AUD))).status, 400);
  assert.equal((await verify(a)).body.decision, 'ALLOW');
  assert.equal((await call('POST', 'revoke', await signStatement(a, 'revoke', AUD))).status, 200);
  assert.equal((await verify(a)).body.decision, 'BLOCK');
  assert.equal((await call('POST', 'register', await signStatement(a, 'register', AUD, profile))).status, 409);
});

test('an audit catches edited, removed and rewritten entries', async () => {
  const { call, logKey } = await registry();
  const keys = await Promise.all([newKey(), newKey(), newKey()]);
  for (const k of keys.slice(0, 2)) await call('POST', 'register', await signStatement(k, 'register', AUD, profile));
  const saved = (await call('GET', 'ledger')).body.treeHead;
  await call('POST', 'register', await signStatement(keys[2], 'register', AUD, profile));
  await call('POST', 'revoke', await signStatement(keys[0], 'revoke', AUD));
  const { treeHead } = (await call('GET', 'ledger')).body;
  const { entries } = (await call('GET', 'entries')).body;
  assert.equal((await auditLog(entries, treeHead, logKey.publicKey, saved)).size, 4);

  const edited = structuredClone(entries);
  edited[1].leaf = edited[1].leaf.replace('"operator":"o"', '"operator":"x"');
  await assert.rejects(auditLog(edited, treeHead, logKey.publicKey), /signature/);
  await assert.rejects(auditLog(entries.slice(1), treeHead, logKey.publicKey), /missing/);

  // An operator who holds the log key drops an entry and signs a new, consistent head.
  const kept = [entries[0], entries[2]];
  const root = await merkleRoot(await Promise.all(kept.map((e) => leafHash(e.leaf))));
  const newHead = await signPayload(logKey, { ...treeHead.payload, size: 2, root });
  await auditLog(kept, newHead, logKey.publicKey);
  await assert.rejects(auditLog(kept, newHead, logKey.publicKey, saved), /REWRITTEN/);
});

test('a damaged ledger file stops the server instead of starting empty', async () => {
  const { call, file } = await registry();
  const key = await newKey();
  await call('POST', 'register', await signStatement(key, 'register', AUD, profile));
  await call('POST', 'revoke', await signStatement(key, 'revoke', AUD));
  const good = fs.readFileSync(file, 'utf8');
  assert.equal((await fileStore(file)).getAgent(key.did).status, 'revoked', 'survives a restart');

  const [first, second] = good.split('\n');
  for (const bad of [`${second}\n`, `${first}\nnot json\n`, good.replace('model\\":\\"m', 'model\\":\\"x'), good.replace('"revoke"', '"register"')]) {
    fs.writeFileSync(file, bad);
    await assert.rejects(fileStore(file));
  }

  // A write cut short by a crash was never confirmed, so only that line is dropped.
  fs.writeFileSync(file, `${good}{"seq":3,"cre`);
  assert.equal((await fileStore(file)).lastEntry().seq, 2);
  assert.equal(fs.readFileSync(file, 'utf8'), good);
});

test('Merkle roots and proofs match RFC 6962', async () => {
  assert.equal(await merkleRoot([]), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  // Published Certificate Transparency test vector: a tree holding one empty leaf.
  assert.equal(await merkleRoot([await leafHash('')]), '6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d');
  const all = await Promise.all(Array.from({ length: 13 }, (_, i) => leafHash(`leaf ${i}`)));
  for (let size = 1; size <= 13; size++) {
    const leaves = all.slice(0, size);
    const root = await merkleRoot(leaves);
    for (let index = 0; index < size; index++) {
      const proof = await inclusionProof(leaves, index);
      assert.ok(await verifyInclusion({ leaf: leaves[index], index, size, proof, root }));
      assert.ok(!(await verifyInclusion({ leaf: all[(index + 1) % 13], index, size, proof, root })));
    }
  }
});

test('canonical JSON sorts keys and refuses ambiguous values', () => {
  assert.equal(canonicalize({ b: [1, 'é'], a: null }), '{"a":null,"b":[1,"é"]}');
  for (const bad of [1.5, NaN, undefined, { 'a b': 1 }, '\ud800']) assert.throws(() => canonicalize(bad));
});

test('the drop-in gate enforces its allow list', async () => {
  const [a, b] = [await newKey(), await newKey()];
  const gate = createGate({ audience: AUD, allow: [a.did], claimNonce: memoryNonceStore({ startedAt: 0 }) });
  const send = async (key) =>
    gate(new Request(`${AUD}/v1?x=1`, { method: 'POST', body: 'hi', headers: { 'X-ACPAR-Proof': await proofFor(key) } }));
  assert.equal((await send(a)).ok, true);
  assert.equal((await send(b)).ok, false);
  assert.equal((await gate(new Request(AUD))).ok, false);
  assert.throws(() => createGate({ audience: AUD }));
});

test('.ots files start with the OpenTimestamps header and digest', () => {
  const file = buildOtsFile(new Uint8Array(32).fill(7), new Uint8Array([9]));
  assert.equal(Buffer.from(file.slice(1, 15)).toString(), 'OpenTimestamps');
  assert.equal(file.length, 31 + 1 + 1 + 32 + 1);
  assert.deepEqual([...file.slice(31, 33)], [1, 8]);
});

test('Python and JavaScript accept each other', async (t) => {
  try {
    execFileSync('python3', ['-c', 'import cryptography'], { stdio: 'ignore' });
  } catch {
    return t.skip('needs Python with the cryptography package');
  }
  const dir = tmp();
  const keyPath = path.join(dir, 'agent-key.json');
  const keyFile = await generateKeyFile();
  fs.writeFileSync(keyPath, JSON.stringify(keyFile));
  const key = await loadKeyFile(keyFile);
  const py = (code, ...args) =>
    execFileSync('python3', ['-c', `import sys\nsys.path.insert(0, "acpar")\nimport acpar\n${code}`, ...args], { encoding: 'utf8' }).trim();
  const fromPython = py('print(acpar.sign_request(acpar.load_key(sys.argv[1]), sys.argv[2], "POST", b"hi"))', keyPath, `${AUD}/v1?x=1`);
  assert.equal((await checkRequest(fromPython, await expected(), open())).did, key.did);
  const out = py(
    `shared = [acpar.Gate(sys.argv[1], {sys.argv[2]}, claim_nonce=acpar.SqliteNonces(sys.argv[4])) for _ in range(2)]
g, other = shared
print(g.check(sys.argv[3], "POST", "/v1?x=1", b"hi"))
tests = [("POST", "/v1?x=1", b"hi"), ("POST", "/v1?x=1", b"no"), ("GET", "/v1?x=1", b"hi"), ("POST", "/", b"hi")]
for m, p, b in tests:
    try: g.check(sys.argv[3], m, p, b); print("ALLOWED")
    except acpar.AcparError as e: print("blocked")
try: other.check(sys.argv[3], "POST", "/v1?x=1", b"hi"); print("ALLOWED")
except acpar.AcparError as e: print("blocked")`,
    AUD, key.did, await proofFor(key), path.join(dir, 'nonces.db')
  );
  assert.equal(out.replaceAll('\r\n', '\n'), [key.did, 'blocked', 'blocked', 'blocked', 'blocked', 'blocked'].join('\n'));
});
