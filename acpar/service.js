/**
 * The ACPAR registry API, shared by the Cloudflare Worker and the self-hosted node.
 *
 * A registry records two kinds of statement, both signed by the agent's own key:
 * "register" and "revoke". The operator cannot create or revoke an agent.
 */

import {
  AcparError,
  appendPeak,
  canonicalize,
  checkRequest,
  checkStatement,
  decodeProof,
  inclusionProof,
  isDid,
  leafHash,
  publicKeyFromDid,
  rootFromPeaks,
  signPayload,
} from './core.js';
import { checkBadge } from './badge.js';
import { checkMandate } from './mandates.js';
import { warningMessage } from './warnings.js';
import { checkWebBotAuth, webBotResolver } from './webbotauth.js';

const PAGE = 100;

function text(value, max, label) {
  if (typeof value !== 'string' || !value.trim() || value.length > max) {
    throw new AcparError(`"${label}" must be 1 to ${max} characters.`);
  }
  return value;
}

function checkProfile(p) {
  text(p.name, 100, 'name');
  text(p.operator, 120, 'operator');
  text(p.model, 120, 'model');
  if (!/^sha256:[0-9a-f]{64}$/.test(p.weights)) throw new AcparError('"weights" must look like sha256:<64 hex>.');
  if (!Array.isArray(p.scope) || p.scope.length > 8) throw new AcparError('"scope" must be a list of up to 8 items.');
  p.scope.forEach((s) => text(s, 64, 'scope'));
  const allowed = ['type', 'did', 'aud', 'iat', 'nonce', 'name', 'operator', 'model', 'weights', 'scope'];
  const extra = Object.keys(p).find((k) => !allowed.includes(k));
  if (extra) throw new AcparError(`Unknown field "${extra}".`);
}

export function describeAgent(agent) {
  const publicKey = publicKeyFromDid(agent.did);
  return {
    did: agent.did,
    status: agent.status,
    publicKey,
    registeredAt: agent.created_at,
    // Typed in by whoever holds the key. Nobody has checked these.
    selfDeclared: JSON.parse(agent.profile),
    selfDeclaredVerified: false,
  };
}

const ok = (body, status = 200) => ({ status, body: { ok: true, ...body } });
const error = (status, message) => ({ status, body: { ok: false, error: message } });
const block = (reason) => ({ status: 403, body: { ok: false, decision: 'BLOCK', reason } });

/**
 * store:       see worker/store.js and sentry-node/store.js
 * logKey:      {did, publicKey, privateKey}, or null if the operator set none
 * audiences:   origins this registry answers to
 * lookupPeer:  optional async (did) => status, for a federated registry
 * warningsAbout: optional, from followWarnings()
 * resolveWebBot: optional, from webBotResolver()
 * heldLocally: optional (id) => why this gate's owner or its immune response has shut `id` out, or null
 * mandates:    optional {issuers, isCancelled}. Every request then needs a mandate that one of
 *              `issuers` signed, and that mandate replaces registration. See mandates.js.
 * badgeIssuers: optional guards. Every request then also needs a badge that one of them signed. See badge.js.
 */
export function createRegistry({
  store,
  logKey,
  audiences,
  lookupPeer = null,
  warningsAbout = null,
  resolveWebBot = webBotResolver(),
  mandates = null,
  heldLocally = () => null,
  badgeIssuers = [],
}) {
  async function treeHead(last) {
    if (!last || !logKey) return null;
    return signPayload(logKey, {
      type: 'tree-head',
      log: logKey.publicKey,
      size: last.seq,
      root: last.merkle_root,
      time: last.created_at,
    });
  }

  async function append(type, statement) {
    const { did } = statement.payload;
    for (let attempt = 0; attempt < 8; attempt++) {
      const agent = await store.getAgent(did);
      if (type === 'register' && agent) return error(409, `This identifier is already ${agent.status}.`);
      if (type === 'revoke' && !agent) return error(404, 'This identifier is not registered here.');
      if (type === 'revoke' && agent.status !== 'active') return error(409, 'This identifier is already revoked.');

      const last = await store.lastEntry();
      const created_at = new Date().toISOString();
      const leaf = canonicalize({ time: created_at, statement });
      const leaf_hash = await leafHash(leaf);
      const peaks = await appendPeak(last ? JSON.parse(last.peaks) : [], leaf_hash);
      const entry = {
        seq: (last?.seq || 0) + 1,
        created_at,
        event_type: type,
        did,
        leaf,
        leaf_hash,
        merkle_root: await rootFromPeaks(peaks),
        peaks: JSON.stringify(peaks),
      };
      const { name, operator, model, weights, scope } = statement.payload;
      const profile = type === 'register' ? JSON.stringify({ name, operator, model, weights, scope }) : null;
      // Returns false when another request took this position first.
      if (await store.append(entry, profile)) {
        return ok({
          did,
          status: type === 'register' ? 'active' : 'revoked',
          receipt: { seq: entry.seq, leaf, leafHash: leaf_hash, root: entry.merkle_root },
          treeHead: await treeHead(entry),
        });
      }
    }
    return error(503, 'The registry is busy. Please try again.');
  }

  async function statusOf(did) {
    const agent = await store.getAgent(did);
    if (agent) return { status: agent.status, agent: describeAgent(agent), source: 'this-registry' };
    const peer = lookupPeer ? await lookupPeer(did) : null;
    return { status: peer || 'unregistered', agent: null, source: peer ? 'peer-registry' : null };
  }

  /** Runs one check. `check` receives the rule that decides whether a signer may pass. */
  async function decide(check, mandate, badge) {
    let found = { source: 'web-bot-auth', agent: null };
    let suspect = null;
    const refuseIfHeld = (id) => {
      const why = heldLocally(id);
      if (why) throw new AcparError(why);
    };
    const refuseIfWarned = async (id) => {
      // The owner chose the mandate issuers. Other operators cannot overrule that.
      if (mandates?.issuers.includes(id)) return;
      const warnings = await warningsAbout?.(id);
      if (warnings) throw new AcparError(warningMessage(warnings));
    };
    const allowed = async (id, payload) => {
      refuseIfHeld(id);
      if (mandates) {
        if (!payload) throw new AcparError('This server needs a signed mandate, which Web Bot Auth cannot carry.');
        const links = await checkMandate(mandate, payload, mandates).catch((err) => {
          // Whoever passed the mandate on answers for it too, or an agent could hide behind new keys.
          if (err.outsideMandate) suspect = decodeProof(mandate).map((m) => m.payload.to);
          throw err;
        });
        // The agent needs no registration, but nobody in the chain may be revoked.
        for (const did of new Set([...links.map((l) => l.did), id])) {
          const seen = await statusOf(did);
          if (!['active', 'unregistered'].includes(seen.status)) throw new AcparError(`${did} is ${seen.status}.`);
          refuseIfHeld(did);
          await refuseIfWarned(did);
          if (did === id) found = { ...seen, source: 'mandate' };
        }
        return true;
      }
      if (!isDid(id)) return true; // Its key came from an address the owner of this gate chose.
      found = await statusOf(id);
      if (found.status !== 'active') throw new AcparError(`This agent is ${found.status}.`);
      await refuseIfWarned(id);
      return true;
    };
    const permit = async (id, payload) => {
      if (!(await allowed(id, payload))) return false;
      if (badgeIssuers.length) {
        const guard = await checkBadge(badge, id, { issuers: badgeIssuers });
        refuseIfHeld(guard); // Shutting out a guard also ends its badges.
      }
      return true;
    };
    try {
      const signer = await check({ permit, claimNonce: store.claimNonce });
      return ok({ decision: 'ALLOW', ...signer, source: found.source, agent: found.agent });
    } catch (err) {
      // `suspect` is set only when the agent's own signature shows it asked for more than it may do.
      if (err instanceof AcparError) return { ...block(err.message), suspect };
      throw err;
    }
  }

  /** Decides on one request. `expected` comes from the gate, never from the agent. */
  const authorize = (proof, expected, mandate, badge) =>
    decide(async (rules) => ({ did: (await checkRequest(proof, expected, rules)).did }), mandate, badge);

  /** The same for a request signed with Web Bot Auth. */
  const authorizeWebBot = (headers, expected) =>
    decide(async (rules) => {
      const { id } = await checkWebBotAuth(headers, expected, { ...rules, resolve: resolveWebBot });
      return isDid(id) ? { did: id } : { webBot: id };
    });

  /** Runs the rules again for a request that was already checked and then had to wait. */
  const stillPermitted = (id, payload, mandate, badge) =>
    decide(async ({ permit }) => {
      if (!(await permit(id, payload))) throw new AcparError('This agent is not permitted.');
      return { did: id };
    }, mandate, badge);

  async function route(method, url, body) {
    const path = url.pathname.replace('/api/acpar/', '');
    const q = url.searchParams;

    if (method === 'POST' && path === 'register') {
      const p = await checkStatement(body, { type: 'register', audiences });
      checkProfile(p);
      return append('register', { payload: p, sig: body.sig });
    }
    if (method === 'POST' && path === 'revoke') {
      const p = await checkStatement(body, { type: 'revoke', audiences });
      if (Object.keys(p).length !== 5) throw new AcparError('Unknown field in revocation.');
      return append('revoke', { payload: p, sig: body.sig });
    }
    if (method === 'POST' && path === 'verify') {
      return authorize(body.proof, {
        audience: body.audience,
        method: body.method,
        path: body.path,
        bodySha256: body.bodySha256,
      }, body.mandate, body.badge);
    }
    if (method === 'GET' && path === 'resolve') {
      const did = q.get('did') || '';
      if (!isDid(did)) return error(400, 'Not a valid did:acpar identifier.');
      const agent = await store.getAgent(did);
      return agent ? ok({ agent: describeAgent(agent) }) : error(404, 'This identifier is not registered here.');
    }
    if (method === 'GET' && path === 'ledger') {
      const last = await store.lastEntry();
      return ok({
        stats: await store.stats(),
        logKey: logKey?.publicKey || null,
        treeHead: await treeHead(last),
        root: last?.merkle_root || null,
        entries: await store.recent(15),
      });
    }
    if (method === 'GET' && path === 'entries') {
      const start = Number(q.get('start') || 1);
      if (!Number.isSafeInteger(start) || start < 1) return error(400, '"start" must be 1 or more.');
      return ok({ entries: await store.entries(start, PAGE) });
    }
    if (method === 'GET' && path === 'inclusion') {
      const seq = Number(q.get('seq'));
      const last = await store.lastEntry();
      if (!last || !Number.isSafeInteger(seq) || seq < 1 || seq > last.seq) return error(404, 'No such entry.');
      const leaves = await store.leafHashes(last.seq);
      return ok({
        leaf: leaves[seq - 1],
        index: seq - 1,
        size: last.seq,
        proof: await inclusionProof(leaves, seq - 1),
        root: last.merkle_root,
        treeHead: await treeHead(last),
      });
    }
    return error(404, 'Not found.');
  }

  return {
    authorize,
    authorizeWebBot,
    stillPermitted,
    currentTreeHead: async () => treeHead(await store.lastEntry()),
    async handle(method, url, body) {
      try {
        return await route(method, url, body);
      } catch (err) {
        if (err instanceof AcparError) return url.pathname.endsWith('/verify') ? block(err.message) : error(400, err.message);
        throw err;
      }
    },
  };
}
