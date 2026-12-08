#!/usr/bin/env node
/**
 * Production static server.
 *
 * Serves the built site from ./dist with gzip, ETag revalidation and a
 * /healthz endpoint for container and load-balancer probes.
 *
 * Environment:
 *   PORT  listening port (default 8080)
 *   HOST  bind address (default 0.0.0.0)
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(here, 'dist');
const PORT = Number(process.env.PORT || 8080);
const HOST = process.env.HOST || '0.0.0.0';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
};

const COMPRESSIBLE = /^(text\/|application\/(json|javascript)|image\/svg\+xml)/;

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
  res.end(body);
}

async function resolveFile(urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0]);
  const rel = decoded === '/' ? '/index.html' : decoded;
  const full = path.join(ROOT, path.normalize(rel));
  if (!full.startsWith(ROOT)) return null;
  try {
    const stat = await fsp.stat(full);
    if (stat.isDirectory()) return { file: path.join(full, 'index.html'), stat: await fsp.stat(path.join(full, 'index.html')) };
    return { file: full, stat };
  } catch {
    return null;
  }
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return send(res, 405, 'Method Not Allowed', { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
  }

  const urlPath = req.url || '/';

  if (urlPath === '/healthz') {
    return send(res, 200, JSON.stringify({ status: 'ok', uptime: Math.round(process.uptime()) }), {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  }

  const hit = await resolveFile(urlPath);
  if (!hit) {
    return send(res, 404, '<!doctype html><meta charset="utf-8"><title>404</title><h1>404 - Not found</h1>', {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    });
  }

  const ext = path.extname(hit.file).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  const etag = `W/"${hit.stat.size.toString(16)}-${hit.stat.mtimeMs.toString(16)}"`;

  const cacheControl = ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';
  const headers = {
    'Content-Type': type,
    'Cache-Control': cacheControl,
    ETag: etag,
    'Last-Modified': hit.stat.mtime.toUTCString(),
  };

  if (req.headers['if-none-match'] === etag) {
    res.writeHead(304, { ...SECURITY_HEADERS, ...headers });
    return res.end();
  }

  let body = await fsp.readFile(hit.file);
  const acceptsGzip = String(req.headers['accept-encoding'] || '').includes('gzip');

  if (acceptsGzip && COMPRESSIBLE.test(type) && body.length > 1024) {
    body = zlib.gzipSync(body, { level: 9 });
    headers['Content-Encoding'] = 'gzip';
    headers.Vary = 'Accept-Encoding';
  }

  headers['Content-Length'] = body.length;
  res.writeHead(200, { ...SECURITY_HEADERS, ...headers });
  if (req.method === 'HEAD') return res.end();
  res.end(body);
});

if (!fs.existsSync(ROOT)) {
  console.error(`Build output not found at ${ROOT}. Run "npm run build" first.`);
  process.exit(1);
}

server.listen(PORT, HOST, () => {
  console.log(`Serving ${ROOT} on http://${HOST}:${PORT} (health: /healthz)`);
});
