'use strict';

/* Minimal dependency-free static server for the offline-first web app.
 * Serves the repo root so index.html and every ./design/* asset resolve.
 * Started by Playwright's webServer config (or run standalone to smoke-test).
 * Usage: node tests/e2e/static-server.cjs [port]
 */

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');
const port = Number(process.argv[2] || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.cjs': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json',
};

function safeJoin(base, target) {
  // Prevent path traversal out of the app root.
  const resolved = path.resolve(base, target);
  if (!resolved.startsWith(base + path.sep) && resolved !== base) return null;
  return resolved;
}

const server = http.createServer((req, res) => {
  try {
    const raw = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let rel = raw === '/' ? '/index.html' : raw;
    const filePath = safeJoin(root, '.' + rel);
    if (!filePath) { res.writeHead(403); res.end('forbidden'); return; }
    fs.stat(filePath, (err, stat) => {
      if (err || !stat || !stat.isFile()) {
        // SPA fallback: any unknown non-asset route returns index.html.
        const index = path.join(root, 'index.html');
        res.writeHead(200, { 'Content-Type': MIME['.html'] });
        fs.createReadStream(index).pipe(res);
        return;
      }
      const type = MIME[path.extname(filePath).toLowerCase()] || 'application/octet-stream';
      res.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*' });
      fs.createReadStream(filePath).pipe(res);
    });
  } catch (error) {
    res.writeHead(500); res.end(String(error));
  }
});

server.listen(port, () => {
  console.log(`ATLAS static server on http://127.0.0.1:${port}`);
});

module.exports = { server, root };
