// Zero-dependency static build: src/pages/**.html -> dist/**/index.html
//
// Each page starts with a JSON meta comment:
//   <!--meta {"title": "...", "description": "...", "nav": "projects"} -->
// A line <!--data:NAME--> embeds src/data/NAME.json for the page's charts.
import { readFile, writeFile, mkdir, readdir, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderPage, SITE, BASE } from './src/layout.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(ROOT, 'src');
const PAGES = path.join(SRC, 'pages');
const DATA = path.join(SRC, 'data');
const DIST = path.join(ROOT, 'dist');

const META_RE = /^<!--meta\s+(\{[\s\S]*?\})\s*-->\s*/;
const DATA_RE = /<!--data:([a-z0-9-]+)-->/g;
const REQUIRED_META = ['title', 'description'];

async function listPages(dir, base = '') {
  const entries = await readdir(dir, { withFileTypes: true });
  const nested = await Promise.all(entries.map((e) => {
    const rel = path.posix.join(base, e.name);
    if (e.isDirectory()) return listPages(path.join(dir, e.name), rel);
    return e.name.endsWith('.html') ? [rel] : [];
  }));
  return nested.flat();
}

// pages/index.html -> /, pages/about.html -> /about/, pages/work/x.html -> /work/x/
function urlFor(rel) {
  const noExt = rel.replace(/\.html$/, '');
  if (noExt === 'index') return '/';
  if (noExt.endsWith('/index')) return `/${noExt.slice(0, -'index'.length)}`;
  return `/${noExt}/`;
}

function parseMeta(rel, raw) {
  const match = raw.match(META_RE);
  if (!match) throw new Error(`${rel}: missing <!--meta {...}--> header`);
  let meta;
  try {
    meta = JSON.parse(match[1]);
  } catch (err) {
    throw new Error(`${rel}: invalid meta JSON (${err.message})`);
  }
  const missing = REQUIRED_META.filter((k) => !meta[k]);
  if (missing.length) throw new Error(`${rel}: meta missing ${missing.join(', ')}`);
  if (meta.description.length > 160) throw new Error(`${rel}: description over 160 characters`);
  return { meta, body: raw.slice(match[0].length) };
}

// Pages are written with root-relative links (/about/); prefix them with the base path.
const LINK_RE = /(\s(?:href|src)=")\/(?!\/)/g;
const SRCSET_RE = /(\ssrcset=")([^"]*)"/g;
function withBase(html) {
  if (!BASE) return html;
  return html
    .replace(LINK_RE, `$1${BASE}/`)
    .replace(SRCSET_RE, (_, attr, list) => `${attr}${list.replace(/(^|,\s*)\/(?!\/)/g, `$1${BASE}/`)}"`);
}

async function embedData(rel, body) {
  const names = [...body.matchAll(DATA_RE)].map((m) => m[1]);
  let out = body;
  for (const name of names) {
    const json = await readFile(path.join(DATA, `${name}.json`), 'utf8').catch(() => {
      throw new Error(`${rel}: data file src/data/${name}.json not found`);
    });
    JSON.parse(json); // fail fast on malformed data
    const safe = json.replace(/</g, '\\u003c');
    out = out.replace(`<!--data:${name}-->`,
      `<script type="application/json" id="data-${name}">${safe}</script>`);
  }
  return out;
}

async function build() {
  await rm(DIST, { recursive: true, force: true });
  await cp(path.join(SRC, 'assets'), path.join(DIST, 'assets'), { recursive: true });

  const pages = await listPages(PAGES);
  const existingPages = new Set(pages);
  const sitemapUrls = [];
  for (const rel of pages) {
    const raw = await readFile(path.join(PAGES, rel), 'utf8');
    const { meta, body } = parseMeta(rel, raw);
    const urlPath = urlFor(rel);
    const html = withBase(renderPage({ meta, body: await embedData(rel, body), urlPath, existingPages }));
    // 404.html must sit at the site root for GitHub Pages.
    const outFile = rel === '404.html' ? path.join(DIST, '404.html') : path.join(DIST, urlPath, 'index.html');
    await mkdir(path.dirname(outFile), { recursive: true });
    await writeFile(outFile, html);
    if (rel !== '404.html') sitemapUrls.push(`${SITE.url}${urlPath}`);
    console.log(`built ${rel === '404.html' ? '/404.html' : urlPath}`);
  }
  await writeFile(path.join(DIST, '.nojekyll'), '');
  await writeFile(path.join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE.url}/sitemap.xml\n`);
  await writeFile(path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${
      sitemapUrls.map((u) => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`);
}

build().catch((err) => {
  console.error(`Build failed: ${err.message}`);
  process.exit(1);
});
