import { canonicalize, loadKeyFile, sha256 } from '../acpar/core.js';
import { stamp } from '../acpar/ots.js';
import { createRegistry } from '../acpar/service.js';
import { d1Store } from './store.js';

const MAX_BODY = 32_768;

/** LOG_KEY is a secret holding a key file made with `node acpar/cli.js keygen`. */
async function registryFor(env, origin) {
  const logKey = env.LOG_KEY ? await loadKeyFile(JSON.parse(env.LOG_KEY)) : null;
  return createRegistry({ store: d1Store(env.DB), logKey, audiences: [origin] });
}

async function readJson(request) {
  const text = await request.text();
  if (text.length > MAX_BODY) return null;
  try {
    const body = JSON.parse(text);
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

async function overLimit(request, env, bucket) {
  if (!env.WRITE_LIMIT) return false;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  return !(await env.WRITE_LIMIT.limit({ key: `${bucket}:${ip}` })).success;
}

const latestAnchor = (env) =>
  env.DB.prepare('SELECT * FROM acpar1_anchors ORDER BY tree_size DESC, anchored_at DESC LIMIT 1').first();

/** Runs hourly. Does nothing if there is no new signed tree head. */
async function anchor(env) {
  await env.DB.prepare('DELETE FROM acpar1_nonces WHERE expires_at < ?').bind(Math.floor(Date.now() / 1000) - 60).run();
  const head = await (await registryFor(env, '')).currentTreeHead();
  if (!head) return;
  const text = canonicalize(head);
  const digest = await sha256(text);
  const digestHex = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
  if (await env.DB.prepare('SELECT 1 FROM acpar1_anchors WHERE digest = ?').bind(digestHex).first()) return;
  const result = await stamp(digest);
  if (!result) {
    console.error(JSON.stringify({ event: 'anchor_failed', size: head.payload.size }));
    return; // Nothing is recorded, so the next run tries again.
  }
  await env.DB.prepare(
    `INSERT INTO acpar1_anchors (digest, anchored_at, tree_size, tree_head, calendar, ots_base64)
     VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT DO NOTHING`
  )
    .bind(digestHex, new Date().toISOString(), head.payload.size, text, result.calendar, btoa(String.fromCharCode(...result.ots)))
    .run();
}

async function anchorResponse(env, file) {
  const row = await latestAnchor(env);
  if (file === '') {
    return Response.json({
      ok: true,
      anchor: row && {
        anchoredAt: row.anchored_at,
        treeSize: row.tree_size,
        sha256: row.digest,
        calendar: row.calendar,
        status: 'submitted',
        note: 'Submitted to a calendar server. Confirm it in Bitcoin with: ots upgrade tree-head.json.ots && ots verify tree-head.json.ots',
        files: ['/api/acpar/anchor/tree-head.json', '/api/acpar/anchor/tree-head.json.ots'],
      },
    });
  }
  if (!row) return Response.json({ ok: false, error: 'Nothing has been anchored yet.' }, { status: 404 });
  const isOts = file.endsWith('.ots');
  return new Response(isOts ? Uint8Array.from(atob(row.ots_base64), (c) => c.charCodeAt(0)) : row.tree_head, {
    headers: {
      'Content-Type': isOts ? 'application/octet-stream' : 'application/json',
      'Content-Disposition': `attachment; filename="${isOts ? 'tree-head.json.ots' : 'tree-head.json'}"`,
    },
  });
}

async function saveBrief(request, env) {
  try {
    const body = (await readJson(request)) || {};
    const name = String(body.name || '').trim().slice(0, 120);
    const contactEmail = String(body.email || '').trim().slice(0, 160);
    const contactPhone = String(body.phone || '').trim().slice(0, 40);
    const bestTime = String(body.bestTime || '').trim().slice(0, 80);
    const notes = String(body.notes || '').trim().slice(0, 1500);
    const recommendedPath = String(body.recommendedPath || '').trim().slice(0, 80);
    const summaryText = String(body.summaryText || '').trim().slice(0, 4000);
    const profileJson = JSON.stringify(body.profile || {}).slice(0, 4000);

    if (!name || (!contactEmail && !contactPhone)) {
      return Response.json(
        { ok: false, error: 'Please provide your name and either an email or phone number.' },
        { status: 400 }
      );
    }

    const result = await env.DB.prepare(
      `INSERT INTO brief_submissions
        (name, contact_email, contact_phone, best_time, notes, recommended_path, summary_text, profile_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        name,
        contactEmail || null,
        contactPhone || null,
        bestTime || null,
        notes || null,
        recommendedPath || 'unspecified',
        summaryText || '',
        profileJson
      )
      .run();

    console.log(
      JSON.stringify({
        event: 'brief_submitted',
        id: result.meta?.last_row_id ?? null,
        recommendedPath,
      })
    );

    return Response.json({
      ok: true,
      id: result.meta?.last_row_id ?? null,
      message: 'Your diagnostic brief has been received by ShareWeaver LLC.',
    });
  } catch (err) {
    console.error(JSON.stringify({ event: 'brief_error', error: String(err) }));
    return Response.json(
      {
        ok: false,
        error:
          'Unable to save brief right now. Please email mybrief@openweightsource.com or info@shareweaverllc.com.',
      },
      { status: 500 }
    );
  }
}

async function api(request, env, url) {
  const { pathname } = url;
  const post = request.method === 'POST';

  if (pathname === '/api/health') return Response.json({ ok: true, service: 'openweightsource', acpar: 'v1' });

  if (pathname === '/api/brief' && post) {
    if (await overLimit(request, env, 'brief')) {
      return Response.json({ ok: false, error: 'Too many requests. Please wait a minute.' }, { status: 429 });
    }
    return saveBrief(request, env);
  }

  if (request.method === 'GET') {
    const file = /^\/api\/acpar\/anchor(?:\/(tree-head\.json(?:\.ots)?))?$/.exec(pathname);
    if (file) return anchorResponse(env, file[1] || '');
  }

  if (pathname.startsWith('/api/acpar/')) {
    if (post && !pathname.endsWith('/verify') && (await overLimit(request, env, 'register'))) {
      return Response.json({ ok: false, error: 'Too many requests. Please wait a minute.' }, { status: 429 });
    }
    const body = post ? await readJson(request) : null;
    if (post && !body) return Response.json({ ok: false, error: 'Send a JSON body under 32 KB.' }, { status: 400 });
    const result = await (await registryFor(env, url.origin)).handle(request.method, url, body);
    return Response.json(result.body, { status: result.status, headers: { 'Cache-Control': 'no-store' } });
  }
  return Response.json({ ok: false, error: 'Not found.' }, { status: 404 });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(request);
    try {
      return await api(request, env, url);
    } catch (err) {
      console.error(JSON.stringify({ event: 'api_error', path: url.pathname, error: String(err) }));
      return Response.json({ ok: false, decision: 'BLOCK', error: 'Internal error.' }, { status: 500 });
    }
  },

  async scheduled(_event, env, ctx) {
    ctx.waitUntil(anchor(env));
  },
};
