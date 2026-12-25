/**
 * Put this in front of any endpoint that uses the standard Request object
 * (Cloudflare Workers, Deno, Bun, Hono, Next.js and similar).
 *
 * Signatures are checked HERE, on your machine. In "registered" mode the only thing
 * a registry learns is which identifiers you look up.
 *
 *   const gate = createGate({ audience: 'https://api.example.com', allow: ['did:acpar:...'] });
 *   const result = await gate(request);
 *   if (!result.ok) return Response.json(result, { status: 403 });
 */

import { AcparError, checkRequest, isDid, memoryNonceStore, PROOF_HEADER, sha256Hex } from './core.js';
import { warningMessage } from './warnings.js';
import { checkWebBotAuth, hasWebBotAuth, webBotResolver } from './webbotauth.js';

/** Asks a registry for one status. Returns null if there was no clear answer, which never counts as active. */
export async function registryStatus(registry, did) {
  try {
    const res = await fetch(`${registry.replace(/\/+$/, '')}/api/acpar/resolve?did=${encodeURIComponent(did)}`, {
      signal: AbortSignal.timeout(5000),
      redirect: 'manual', // Workers do not support 'error'. A redirect is not ok, so it is refused below.
    });
    if (res.status === 404 && (await res.json()).ok === false) return 'unregistered';
    if (!res.ok) return null;
    const { agent } = await res.json();
    return agent?.did === did ? agent.status : null;
  } catch {
    return null;
  }
}

/**
 * Pick exactly one rule:
 *   allow: [...]       only these identifiers (no registry needed)
 *   registry: 'https'  any identifier that registry lists as active
 *   anyValidKey: true  any correctly signed request, when you only need a stable identity
 *
 * webBots: optional. Also accept agents that sign with Web Bot Auth and publish their keys at
 * these addresses, such as ['https://chatgpt.com']. Agents with a did:acpar key may sign either
 * way without being listed here.
 *
 * cacheSeconds: how long an "active" answer from the registry is reused (default 10).
 * Use 0 to ask every time, so a revocation applies at once.
 *
 * warningsAbout: optional, from followWarnings() in warnings.js. Blocks agents that operators
 * you follow have warned about.
 *
 * claimNonce: replace this if you run more than one process, so replays are caught across all.
 */
export function createGate({ audience, allow, registry, anyValidKey, warningsAbout, cacheSeconds = 10, webBots = [], claimNonce = memoryNonceStore() }) {
  if (!audience) throw new Error('createGate needs an audience, such as https://api.example.com');
  if ([allow, registry, anyValidKey].filter(Boolean).length !== 1) {
    throw new Error('createGate needs exactly one of: allow, registry, anyValidKey.');
  }
  const cache = new Map();
  const resolve = webBotResolver({ agents: webBots, dids: allow || [] });

  async function permit(did) {
    if (!isDid(did)) return true; // Its key came from an address in webBots.
    if (!(await permitted(did))) return false;
    const found = await warningsAbout?.(did);
    if (found) throw new AcparError(warningMessage(found));
    return true;
  }

  async function permitted(did) {
    if (allow) return allow.includes(did);
    if (anyValidKey) return true;
    const hit = cache.get(did);
    if (hit && hit.until > Date.now()) return hit.active;
    const active = (await registryStatus(registry, did)) === 'active';
    if (cache.size > 10_000) cache.clear();
    if (active) cache.set(did, { active, until: Date.now() + cacheSeconds * 1000 });
    return active;
  }

  return async function gate(request) {
    const url = new URL(request.url);
    try {
      const body = new Uint8Array(await request.clone().arrayBuffer());
      const expected = { audience, method: request.method, path: url.pathname + url.search };
      if (!request.headers.get(PROOF_HEADER) && hasWebBotAuth(request.headers)) {
        const { id } = await checkWebBotAuth(request.headers, { ...expected, body }, { resolve, permit, claimNonce });
        return { ok: true, decision: 'ALLOW', ...(isDid(id) ? { did: id } : { webBot: id }) };
      }
      const proof = request.headers.get(PROOF_HEADER);
      const { did } = await checkRequest(proof, { ...expected, bodySha256: await sha256Hex(body) }, { permit, claimNonce });
      return { ok: true, decision: 'ALLOW', did };
    } catch (err) {
      if (err instanceof AcparError) return { ok: false, decision: 'BLOCK', reason: err.message };
      throw err;
    }
  };
}
