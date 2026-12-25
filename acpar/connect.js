/**
 * Lets ordinary apps use a protected server. It listens on this computer only, signs each
 * request with your key and passes it on. Point the app at http://127.0.0.1:<port>.
 * With `signatureAgent` (your website) it signs the Web Bot Auth way.
 * With `mandate` (an encoded mandate) it sends that along.
 * With `dockerApps`, apps inside Docker Desktop on this computer may use it too.
 * With `readBadge` it sends the badge that function returns, read again for each request.
 */

import http from 'node:http';
import { BADGE_HEADER } from './badge.js';
import { PROOF_HEADER, signRequest } from './core.js';
import { forward, readBody } from './forward.js';
import { MANDATE_HEADER } from './mandates.js';
import { signWebBotAuth } from './webbotauth.js';

const MAX_BODY = 100 * 1024 * 1024;

export function startConnector({ key, origin, port, signatureAgent, mandate, readBadge, dockerApps = false }) {
  const server = http.createServer(async (req, res) => {
    const refuse = (status, error) => {
      res.writeHead(status, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: false, error }));
    };
    try {
      const { port: actual } = server.address();
      const local = [`127.0.0.1:${actual}`, `localhost:${actual}`];
      // Apps inside Docker Desktop call this computer by this name. A web page could borrow the name on a
      // hostile network, and browsers do not always mark such a request. So it is off by default, and
      // requests that look like a browser are refused there.
      if (dockerApps && !/mozilla/i.test(req.headers['user-agent'] || '')) local.push(`host.docker.internal:${actual}`);
      // Without these two checks, any web page you visit could use your key.
      if (!local.includes(req.headers.host)) return refuse(403, 'Use http://127.0.0.1.');
      if (req.headers.origin || (req.headers['sec-fetch-site'] ?? 'none') !== 'none') {
        return refuse(403, 'Web pages may not use this connection.');
      }
      if (!req.url.startsWith('/') || req.url.startsWith('//')) return refuse(400, 'Bad request path.');
      const url = new URL(req.url, origin);
      req.url = url.pathname + url.search;
      const body = await readBody(req, MAX_BODY);
      if (!body) return refuse(413, 'Request body is too large.');
      const request = { url: url.href, method: req.method, body };
      const signed = signatureAgent
        ? await signWebBotAuth(key, { ...request, signatureAgent })
        : { [PROOF_HEADER]: await signRequest(key, { ...request, mandate }), ...(mandate ? { [MANDATE_HEADER]: mandate } : {}) };
      // Signing can wait for a person to touch a USB key. If the app gave up meanwhile, send nothing.
      if (res.destroyed) return;
      const badge = readBadge?.();
      if (badge) signed[BADGE_HEADER] = badge;
      const extra = Object.fromEntries(Object.entries(signed).map(([name, value]) => [name.toLowerCase(), value]));
      await forward({ origin, req, body, res, extra: { ...extra, host: url.host } });
    } catch (err) {
      console.error(String(err));
      if (res.headersSent) res.destroy();
      else refuse(500, 'Could not sign the request.');
    }
  });
  return new Promise((resolve, reject) => {
    server.on('error', reject);
    server.listen(port, '127.0.0.1', () => resolve(server));
  });
}
