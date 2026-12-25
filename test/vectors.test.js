// Runs the published test vectors against both the JavaScript and the Python version.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import test from 'node:test';
import {
  bytesToHex, canonicalize, checkRequest, inclusionProof, leafHash, loadKeyFile, memoryNonceStore,
  merkleRoot, sha256Hex, signPayload, toBase64Url, verifyInclusion,
} from '../acpar/core.js';
import { checkMandate } from '../acpar/mandates.js';

const v = JSON.parse(fs.readFileSync(new URL('../test-vectors/v1.json', import.meta.url), 'utf8'));
const { audience, allow, mandateIssuers, now } = v.gate;

const answer = (promise) => promise.then(() => true, (err) => {
  assert.equal(err.constructor.name, 'AcparError', err.stack);
  return false;
});
const permit = (did) => allow.includes(did);
const expected = async (c) => ({ audience, now, method: c.method, path: c.path, bodySha256: await sha256Hex(c.body) });

test('test vectors: canonical JSON', async () => {
  for (const { input, output, sha256 } of v.canonicalJson.accept) {
    assert.equal(canonicalize(input), output);
    assert.equal(await sha256Hex(output), sha256);
  }
  for (const { json, why } of v.canonicalJson.refuse) assert.throws(() => canonicalize(JSON.parse(json)), why);
});

test('test vectors: keys and signing', async () => {
  const { seed, publicKey, did } = v.keys.agent;
  const url = (hex) => Buffer.from(hex, 'hex').toString('base64url');
  const key = await loadKeyFile({
    format: 'acpar-key-v1', did, privateKeyJwk: { kty: 'OKP', crv: 'Ed25519', x: url(publicKey), d: url(seed) },
  });
  const { payload, signedText, signedTextSha256, sig, header } = v.signing;
  assert.equal(`ACPAR-v1\n${canonicalize(payload)}`, signedText);
  assert.equal(await sha256Hex(signedText), signedTextSha256);
  const signed = await signPayload(key, payload);
  assert.equal(signed.sig, sig);
  assert.equal(toBase64Url(canonicalize(signed)), header);
});

test('test vectors: requests in JavaScript', async () => {
  const claimNonce = memoryNonceStore({ startedAt: 0 });
  for (const c of v.requests) {
    assert.equal(await answer(checkRequest(c.header, await expected(c), { permit, claimNonce })), c.accept, c.name);
  }
});

test('test vectors: mandates', async () => {
  const claimNonce = memoryNonceStore({ startedAt: 0 });
  for (const c of v.mandates) {
    // Every request here is good on its own, so a refusal can only come from the mandate.
    const request = await checkRequest(c.header, await expected(c), { permit, claimNonce });
    assert.equal(await answer(checkMandate(c.mandate, request, { issuers: mandateIssuers, now })), c.accept, c.name);
  }
});

test('test vectors: log', async () => {
  const { leaves, leafHashes, roots, inclusion } = v.log;
  assert.deepEqual(await Promise.all(leaves.map(leafHash)), leafHashes);
  for (const [size, root] of roots.entries()) assert.equal(await merkleRoot(leafHashes.slice(0, size)), root);
  for (const { index, size, proof } of inclusion) {
    assert.deepEqual(await inclusionProof(leafHashes, index), proof);
    const check = { leaf: leafHashes[index], index, size, proof, root: roots[size] };
    assert.ok(await verifyInclusion(check));
    assert.equal(await verifyInclusion({ ...check, leaf: bytesToHex(crypto.randomBytes(32)) }), false);
  }
});

const PYTHON = `
import json, sys, types
sys.path.insert(0, "acpar")
import acpar
v = json.load(open("test-vectors/v1.json", encoding="utf-8"))
clock = v["gate"]["now"]
acpar.time = types.SimpleNamespace(time=lambda: clock, sleep=None)
gate = acpar.Gate(v["gate"]["audience"], v["gate"]["allow"], acpar.MemoryNonces(started_at=0))
assert all(acpar.canonicalize(c["input"]) == c["output"] for c in v["canonicalJson"]["accept"])
wrong = []
for c in v["requests"]:
    try:
        gate.check(c["header"], c["method"], c["path"], c["body"].encode())
        accepted = True
    except acpar.AcparError:
        accepted = False
    if accepted != c["accept"]:
        wrong.append(c["name"])
print(json.dumps(wrong))
`;
const python = process.platform === 'win32' ? 'python' : 'python3';
const hasPython = spawnSync(python, ['-c', 'import cryptography']).status === 0;

test('test vectors: requests in Python', { skip: !hasPython && 'Python with cryptography is not installed' }, () => {
  const run = spawnSync(python, ['-B', '-c', PYTHON], { encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout), []);
});
