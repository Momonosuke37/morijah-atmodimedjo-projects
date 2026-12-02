// Shared page shell: <head> metadata, header navigation, footer contact.
// GitHub account that hosts the site; the Pages address is <user>.github.io/<repo>.
const GITHUB_USER = 'Momonosuke37';
const GITHUB_REPO = 'morijah-atmodimedjo-projects';

export const SITE = Object.freeze({
  name: 'Morijah Atmodimedjo',
  url: `https://${GITHUB_USER.toLowerCase()}.github.io/${GITHUB_REPO}`,
  email: 'morijah.atmodimedjo@gmail.com',
  linkedin: 'https://www.linkedin.com/in/morijah-atmodimedjo/',
  github: `https://github.com/${GITHUB_USER}`,
  ogImage: '/assets/img/og.png',
});

// Path the site is served under ('' at a domain root, '/<repo>' on GitHub Pages).
export const BASE = new URL(SITE.url).pathname.replace(/\/$/, '');

// Nav entries show only when their target page exists in the build.
export const NAV = Object.freeze([
  { key: 'projects', label: 'Work', href: '/work/', page: 'work/index.html', fallback: '/#work' },
  { key: 'about', label: 'About', href: '/about/', page: 'about.html' },
  { key: 'skills', label: 'Skills', href: '/skills/', page: 'skills.html' },
  { key: 'resume', label: 'Resume', href: '/resume/', page: 'resume.html' },
]);

const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self'",
  "img-src 'self' data:",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function navHtml(active, existingPages) {
  return NAV.map((item) => {
    const exists = existingPages.has(item.page);
    if (!exists && !item.fallback) return '';
    const href = exists ? item.href : item.fallback;
    const current = item.key === active ? ' aria-current="page"' : '';
    return `<li><a href="${href}"${current}>${item.label}</a></li>`;
  }).join('');
}

export function renderPage({ meta, body, urlPath, existingPages }) {
  const title = meta.title === SITE.name ? SITE.name : `${meta.title} | ${SITE.name}`;
  const canonical = SITE.url + urlPath;
  const desc = escapeHtml(meta.description);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${CSP}">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${desc}">
<link rel="canonical" href="${canonical}">
<meta property="og:type" content="website">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${desc}">
<meta property="og:url" content="${canonical}">
<meta property="og:image" content="${SITE.url}${meta.ogImage || SITE.ogImage}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Morijah Atmodimedjo, economist and data analyst">
<meta property="og:site_name" content="${SITE.name}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#000000">
<link rel="icon" href="/assets/img/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/archivo-latin-var.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/css/site.css">
<script src="/assets/js/charts.js" defer></script>
<script src="/assets/js/main.js" defer></script>
<script src="/assets/js/scroll.js" defer></script>
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<div class="scroll-edge" aria-hidden="true"></div>
<header class="site-header">
  <nav aria-label="Main" class="nav glass">
    <a class="brand" href="/"><span class="brand-full">${SITE.name}</span><span class="brand-short">Morijah A.</span></a>
    <ul>${navHtml(meta.nav, existingPages)}</ul>
  </nav>
</header>
<main id="main">
${body}
</main>
<footer class="site-footer" id="contact">
  <div class="wrap">
    <p class="footer-lede">Open to data, pricing, forecasting and economic research roles, remote or in South Florida.</p>
    <a class="footer-mail" href="mailto:${SITE.email}">${SITE.email}</a>
    <ul class="footer-links">
      <li><a href="${SITE.linkedin}" target="_blank" rel="noopener noreferrer">LinkedIn<span class="sr-only"> (opens in a new tab)</span></a></li>
      <li><a href="${SITE.github}" target="_blank" rel="noopener noreferrer">GitHub<span class="sr-only"> (opens in a new tab)</span></a></li>
      <li><a href="/assets/Morijah-Atmodimedjo-Resume.pdf" download>Resume (PDF)</a></li>
    </ul>
  </div>
</footer>
</body>
</html>
`;
}
