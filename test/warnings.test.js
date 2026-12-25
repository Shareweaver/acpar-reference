import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { generateKeyFile, loadKeyFile, memoryNonceStore, signPayload, signRequest } from '../acpar/core.js';
import { createGate } from '../acpar/gate.js';
import { checkWarnings, followWarnings, signWarnings } from '../acpar/warnings.js';

const newKey = async () => loadKeyFile(await generateKeyFile());
const since = Math.floor(Date.now() / 1000);
const about = (key, reason = 'spam') => ({ about: key.did, reason, since });

test('warnings from followed operators block an agent once enough agree', async (t) => {
  const [bad, good, ...ops] = await Promise.all(Array.from({ length: 5 }, newKey));
  const files = {};
  const server = http.createServer((req, res) => {
    if (!files[req.url]) res.statusCode = 500;
    res.end(JSON.stringify(files[req.url] || {}));
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const feeds = ops.map((k, i) => ({ did: k.did, url: `http://127.0.0.1:${server.address().port}/${i}` }));
  const follow = (o = {}) => followWarnings({ feeds, refreshSeconds: 0, ...o });
  // With refreshSeconds 0 each call starts a reload; the second call sees its result.
  const settled = async (f, did) => {
    await new Promise((r) => setTimeout(r, 60)); // let any earlier reload finish
    await f(did);
    await new Promise((r) => setTimeout(r, 60));
    return f(did);
  };

  files['/0'] = await signWarnings(ops[0], [about(bad)]);
  files['/1'] = await signWarnings(ops[1], []);
  const f = follow();
  assert.equal(await settled(f, bad.did), null, 'one of three is not a majority');
  assert.equal((await follow({ threshold: 1 })(bad.did)).length, 1);

  files['/1'] = await signWarnings(ops[1], [about(bad, 'abuse')]);
  assert.equal((await settled(f, bad.did)).length, 2);
  assert.equal(await f(good.did), null);
  assert.equal(await follow({ ignore: [bad.did] })(bad.did), null, 'the owner can overrule warnings');

  files['/1'] = null;
  assert.equal((await settled(f, bad.did)).length, 2, 'a feed going offline does not erase its warnings');
  files['/1'] = await signWarnings(ops[1], []);
  assert.equal(await settled(f, bad.did), null, 'a warning can be withdrawn');

  const audience = 'https://gate.example';
  const gate = createGate({ audience, anyValidKey: true, warningsAbout: follow({ threshold: 1 }), claimNonce: memoryNonceStore({ startedAt: 0 }) });
  const send = async (key) =>
    gate(new Request(`${audience}/x`, { headers: { 'X-ACPAR-Proof': await signRequest(key, { url: `${audience}/x` }) } }));
  assert.match((await send(bad)).reason, /warned about this agent \(spam\)/);
  assert.equal((await send(good)).ok, true);
});

test('forged, stale, expired and malformed lists are refused', async () => {
  const [op, other] = [await newKey(), await newKey()];
  const list = await signWarnings(op, [about(other)]);
  assert.equal((await checkWarnings(list, op.did)).list.length, 1);
  await assert.rejects(checkWarnings(list, other.did), /expected operator/);
  await assert.rejects(checkWarnings({ ...list, payload: { ...list.payload, list: [] } }, op.did), /signature/);
  await assert.rejects(checkWarnings(list, op.did, list.payload.iat + 1), /older/);
  const custom = (o) => signPayload(op, { ...list.payload, ...o });
  await assert.rejects(checkWarnings(await custom({ iat: 1, exp: 2 }), op.did), /expired/);
  await assert.rejects(checkWarnings(await custom({ exp: list.payload.iat + 1e9 }), op.did), /dates/);
  await assert.rejects(checkWarnings(await custom({ list: [{ about: 'x' }] }), op.did), /Invalid/);
  assert.throws(() => signWarnings(op, [about(op)]), /own author/);
  assert.throws(() => followWarnings({ feeds: [{ did: op.did, url: 'x' }], threshold: 2 }));
});
