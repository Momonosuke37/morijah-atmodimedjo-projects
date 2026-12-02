// Local preview server for dist/ (localhost only), mounted at the site's base path.
// Usage: node serve.mjs [port]
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { BASE } from './src/layout.mjs';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist');
const PORT = Number(process.argv[2]) || 8080;
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript',
  '.json': 'application/json', '.jpg': 'image/jpeg', '.webp': 'image/webp',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.pdf': 'application/pdf',
};

async function resolve(urlPath) {
  const clean = path.normalize(decodeURIComponent(urlPath.split('?')[0]));
  const file = path.join(DIST, clean);
  if (!file.startsWith(DIST)) return null; // block path traversal
  const info = await stat(file).catch(() => null);
  if (info?.isDirectory()) return path.join(file, 'index.html');
  return info ? file : null;
}

http.createServer(async (req, res) => {
  if (BASE && (req.url === '/' || req.url === BASE)) {
    res.writeHead(302, { Location: `${BASE}/` });
    res.end();
    return;
  }
  // Like GitHub Pages, only paths under the base path exist.
  const inBase = !BASE || req.url.startsWith(`${BASE}/`);
  const file = inBase ? await resolve(req.url.slice(BASE.length)) : null;
  const body = file && (await readFile(file).catch(() => null));
  if (!body) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  res.end(body);
}).listen(PORT, '127.0.0.1', () => console.log(`Preview: http://localhost:${PORT}${BASE}/`));
