/** Passes one request to another server and streams the answer back. Node.js only. */

import http from 'node:http';
import https from 'node:https';

const HOP_BY_HOP = [
  'connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'host',
  'content-length', 'expect',
];

/** Reads a whole request body, or returns null if it is over `max` bytes. */
export async function readBody(req, max) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > max) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Sends `req` to the server at `origin`. There is no time limit, because loading a large
 * model can take minutes. `extra` headers replace any X-ACPAR-* headers from the caller.
 */
export function forward({ origin, req, body, res, extra }) {
  const headers = {};
  for (const [name, value] of Object.entries(req.headers)) {
    if (!HOP_BY_HOP.includes(name) && !name.startsWith('x-acpar-')) headers[name] = value;
  }
  if (body.length) headers['content-length'] = body.length;
  const target = new URL(origin);
  const client = target.protocol === 'https:' ? https : http;
  return new Promise((resolve) => {
    const out = client.request(
      {
        protocol: target.protocol,
        hostname: target.hostname.replace(/^\[|\]$/g, ''),
        port: target.port,
        method: req.method,
        path: req.url,
        headers: { ...headers, ...extra },
      },
      (answer) => {
        const back = { ...answer.headers };
        for (const name of HOP_BY_HOP) if (name !== 'content-length') delete back[name];
        res.writeHead(answer.statusCode, back);
        res.flushHeaders();
        answer.pipe(res);
        answer.on('error', () => res.destroy());
        answer.on('close', resolve);
      }
    );
    out.on('error', () => {
      if (res.headersSent) res.destroy();
      else {
        res.writeHead(502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ ok: false, error: 'The AI server did not answer.' }));
      }
      resolve();
    });
    // Stop the model working when the caller goes away.
    res.on('close', () => out.destroy());
    out.end(body);
  });
}
