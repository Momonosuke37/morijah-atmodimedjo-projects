// Scroll-scrubbed effects. Every effect is a pure function of scroll position, so it
// pauses when scrolling pauses and reverses when scrolling back up (no one-shot timers).
// Respects prefers-reduced-motion: nothing here runs and all content stays fully visible.
(() => {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);

  // Progress of an element moving up through the viewport: 0 when its top reaches
  // `start` (fraction of viewport height from the top), 1 after it travels `span` more.
  function progress(el, start, span) {
    const vh = window.innerHeight;
    return clamp01((vh * start - el.getBoundingClientRect().top) / (vh * span));
  }

  // ---- Focus-in: items sharpen and settle as they reach the reading line ----
  const REVEAL = '.index li, .cs-section, .figure, .chapter-body, .about-band > div, .skill-table tbody tr, .loop li, .facts li, .split-head, .section-title';
  const reveals = [...document.querySelectorAll(REVEAL)].filter((el) => !el.closest('.story'));

  // ---- Rolling numbers: the number in a figure counts to its value with scroll ----
  // Parses the first number in the element's first text node and keeps its formatting.
  const NUM_RE = /^([^\d−-]*)([−-]?)(\d[\d,]*)(?:\.(\d+))?(.*)$/s;
  const counters = [...document.querySelectorAll('.index .fig, .facts strong')].map((el) => {
    const node = [...el.childNodes].find((c) => c.nodeType === Node.TEXT_NODE && /\d/.test(c.textContent));
    const m = node && node.textContent.match(NUM_RE);
    if (!m) return null;
    const [, pre, sign, int, dec = '', post] = m;
    const value = Number(int.replace(/,/g, '') + (dec ? `.${dec}` : ''));
    const isYear = !dec && !sign && value >= 1900 && value <= 2100 && !post.trim();
    if (isYear) return null; // a year shouldn't count up from zero
    return { el, node, original: node.textContent, pre, sign, post, value, decimals: dec.length, comma: int.includes(',') };
  }).filter(Boolean);

  function renderCount(c, t) {
    if (t >= 1) { c.node.textContent = c.original; return; }
    let v = (c.value * easeOut(t)).toFixed(c.decimals);
    if (c.comma) v = Number(v).toLocaleString('en-US', { minimumFractionDigits: c.decimals });
    c.node.textContent = `${c.pre}${c.sign}${v}${c.post}`;
  }

  // ---- Name squeeze, portrait zoom, chapter focus ----
  const heroName = document.querySelector('.hero-name');
  const zooms = [...document.querySelectorAll('.about-band img, .about-grid .portrait img')];
  const chapters = [...document.querySelectorAll('.chapter')];

  let ticking = false;
  function frame() {
    ticking = false;
    reveals.forEach((el) => {
      const t = easeOut(progress(el, 0.96, 0.32));
      el.style.opacity = String(0.08 + 0.92 * t);
      el.style.transform = t < 1 ? `translate3d(0, ${(1 - t) * 36}px, 0) scale(${0.985 + 0.015 * t})` : '';
      el.style.filter = t < 1 ? `blur(${(1 - t) * 8}px)` : '';
    });
    counters.forEach((c) => renderCount(c, progress(c.el, 0.98, 0.42)));
    if (heroName) {
      const t = clamp01(window.scrollY / (heroName.offsetHeight * 2.2));
      heroName.style.fontVariationSettings = `'wdth' ${125 - 25 * t}`; // font's width axis spans 100-125
      heroName.style.opacity = String(1 - 0.75 * t);
    }
    zooms.forEach((img) => {
      const t = easeOut(progress(img, 1.0, 0.7));
      img.style.transform = `scale(${0.86 + 0.14 * t})`;
      img.style.borderRadius = `${64 - 36 * t}px`;
    });
    const mid = window.innerHeight * 0.45;
    chapters.forEach((ch) => {
      const r = ch.getBoundingClientRect();
      ch.classList.toggle('is-current', r.top < mid && r.bottom > mid);
    });
  }
  const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  // Effects start on the first scroll. Until then, everything below the fold is off-screen
  // anyway, so content rests at full strength and nothing visibly changes on arrival.
  window.addEventListener('scroll', request, { passive: true });
  window.addEventListener('resize', () => { if (window.scrollY > 0) request(); });
  document.documentElement.classList.add('scrubbed');
  if (window.scrollY > 0) frame(); // e.g. a reload partway down the page
})();
