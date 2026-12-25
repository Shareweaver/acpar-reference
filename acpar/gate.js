/**
 * Put this in front of any endpoint that uses the standard Request object
 * (Cloudflare Workers, Deno, Bun, Hono, Next.js and similar).
 *
 * Signatures are checked HERE, on your machine. In "registered" mode the only thing
 * a registry learns is which identifier you looked up, at most once a minute.
 *
 *   const gate = createGate({ audience: 'https://api.example.com', allow: ['did:acpar:...'] });
 *   const result = await gate(request);
 *   if (!result.ok) return Response.json(result, { status: 403 });
 */

import { AcparError, checkRequest, memoryNonceStore, PROOF_HEADER, sha256Hex } from './core.js';

/** Asks a registry for one status. Any problem counts as "not active". */
export async function registryStatus(registry, did) {
  try {
    const res = await fetch(`${registry.replace(/\/+$/, '')}/api/acpar/resolve?did=${encodeURIComponent(did)}`, {
      signal: AbortSignal.timeout(5000),
      redirect: 'error',
    });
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
 * claimNonce: replace this if you run more than one process, so replays are caught across all.
 */
export function createGate({ audience, allow, registry, anyValidKey, claimNonce = memoryNonceStore() }) {
  if (!audience) throw new Error('createGate needs an audience, such as https://api.example.com');
  if ([allow, registry, anyValidKey].filter(Boolean).length !== 1) {
    throw new Error('createGate needs exactly one of: allow, registry, anyValidKey.');
  }
  const cache = new Map();

  async function permitted(did) {
    if (allow) return allow.includes(did);
    if (anyValidKey) return true;
    const hit = cache.get(did);
    if (hit && hit.until > Date.now()) return hit.active;
    const active = (await registryStatus(registry, did)) === 'active';
    if (cache.size > 10_000) cache.clear();
    if (active) cache.set(did, { active, until: Date.now() + 60_000 });
    return active;
  }

  return async function gate(request) {
    const url = new URL(request.url);
    try {
      const { did } = await checkRequest(
        request.headers.get(PROOF_HEADER),
        {
          audience,
          method: request.method,
          path: url.pathname + url.search,
          bodySha256: await sha256Hex(new Uint8Array(await request.clone().arrayBuffer())),
        },
        { permit: permitted, claimNonce }
      );
      return { ok: true, decision: 'ALLOW', did };
    } catch (err) {
      if (err instanceof AcparError) return { ok: false, decision: 'BLOCK', reason: err.message };
      throw err;
    }
  };
}
