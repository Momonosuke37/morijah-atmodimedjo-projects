// Page behavior: hero lens, chart wiring, project filters. No scroll animations.
(() => {
  'use strict';
  const { Charts } = window;
  const NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmtSigned = (v, d = 2) => v.toFixed(d).replace('-', '−');
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthName = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;

  // ---------- Hero: Liquid Glass lens over the real oil / XOM series ----------
  function heroLens(stage) {
    const { series: s } = Charts.readData('oil');
    const n = s.dates.length;
    const all = [...s.oil, ...s.xom];
    const lo = Math.min(...all), hi = Math.max(...all);
    const VW = 1000, VH = 300, PAD = 18;
    const vx = (i) => (i / (n - 1)) * VW;
    const vy = (v) => PAD + (1 - (v - lo) / (hi - lo)) * (VH - 2 * PAD);
    const pathFor = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${vx(i).toFixed(1)},${vy(v).toFixed(1)}`).join('');

    // withSweep: lines sit inside a clip whose width reveals them left to right
    // (dash offsets are unreliable with non-scaling strokes, so the reveal uses a clip).
    function makeSvg(cls, withSweep = false) {
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      svg.setAttribute('aria-hidden', 'true');
      if (cls) svg.setAttribute('class', cls);
      let parent = svg;
      const addPaths = (target, opacity) => [['xom', 'var(--signal)'], ['oil', 'var(--paper)']].forEach(([k, color]) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', pathFor(s[k]));
        p.setAttribute('fill', 'none');
        p.setAttribute('stroke', color);
        p.setAttribute('stroke-width', '2');
        p.setAttribute('stroke-linejoin', 'round');
        p.setAttribute('vector-effect', 'non-scaling-stroke');
        if (opacity < 1) p.setAttribute('stroke-opacity', String(opacity));
        p.dataset.series = k;
        target.appendChild(p);
      });
      if (withSweep) {
        addPaths(svg, 0.16); // faint full outline for context while the bright line sweeps
        const clip = document.createElementNS(NS, 'clipPath');
        clip.id = 'lens-sweep';
        const rect = document.createElementNS(NS, 'rect');
        ['x', 'y'].forEach((a) => rect.setAttribute(a, '-10'));
        rect.setAttribute('height', String(VH + 20));
        rect.setAttribute('width', String(VW + 20));
        clip.appendChild(rect);
        const defs = document.createElementNS(NS, 'defs');
        defs.appendChild(clip);
        svg.appendChild(defs);
        parent = document.createElementNS(NS, 'g');
        parent.setAttribute('clip-path', 'url(#lens-sweep)');
        svg.appendChild(parent);
        svg.sweep = (t) => rect.setAttribute('width', String(10 + VW * t));
      }
      addPaths(parent, 1);
      return svg;
    }

    const base = makeSvg('base', true);
    stage.prepend(base);
    const lens = stage.querySelector('.lens');
    const read = stage.querySelector('.lens-read');
    const zoomed = makeSvg();
    lens.appendChild(zoomed);
    const ZOOM = 2.4;
    let idx = 0, raf = 0;

    function place(i) {
      idx = Math.max(0, Math.min(n - 1, Math.round(i)));
      const w = stage.clientWidth, h = stage.clientHeight;
      const px = (idx / (n - 1)) * w;
      const py = (vy(s.oil[idx]) / VH) * h;
      const r = lens.offsetWidth / 2;
      lens.style.transform = `translate(${px}px, ${py}px)`;
      zoomed.style.width = `${w * ZOOM}px`;
      zoomed.style.height = `${h * ZOOM}px`;
      zoomed.style.transform = `translate(${r - px * ZOOM}px, ${r - py * ZOOM}px)`;
      // Readout sits below the lens, or flips above it when the line is low on the chart.
      const half = read.offsetWidth / 2 + 8; // keep the whole readout on screen
      const clampX = Math.max(half, Math.min(w - half, px));
      const readH = read.offsetHeight;
      const below = py + r + 14;
      const readY = below + readH > h ? py - r - 14 - readH : below;
      read.style.transform = `translate(calc(${clampX}px - 50%), ${readY}px)`;
      read.querySelector('strong').textContent = monthName(s.dates[idx]);
      read.querySelector('.oil').textContent = `Oil $${s.oil_usd[idx].toFixed(2)} a barrel`;
      read.querySelector('.xom').textContent = `ExxonMobil $${s.xom_usd[idx].toFixed(2)} a share`;
      stage.setAttribute('aria-valuenow', String(idx));
      stage.setAttribute('aria-valuetext', `${monthName(s.dates[idx])}: oil $${s.oil_usd[idx].toFixed(2)} a barrel, ExxonMobil $${s.xom_usd[idx].toFixed(2)} a share`);
    }

    function glideTo(target, duration) {
      cancelAnimationFrame(raf);
      const from = idx, t0 = performance.now();
      const ease = (t) => 1 - Math.pow(1 - t, 4);
      const step = (now) => {
        const t = Math.min(1, (now - t0) / duration);
        place(from + (target - from) * ease(t));
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    const crash = s.dates.indexOf('2020-04');
    const rest = crash >= 0 ? crash : n - 1;
    const fromPointer = (e) => ((e.clientX - stage.getBoundingClientRect().left) / stage.clientWidth) * (n - 1);
    stage.addEventListener('pointermove', (e) => { cancelAnimationFrame(raf); place(fromPointer(e)); });
    stage.addEventListener('pointerdown', (e) => { cancelAnimationFrame(raf); place(fromPointer(e)); });
    stage.addEventListener('keydown', (e) => {
      const stepSize = e.shiftKey ? 12 : 1;
      const moves = { ArrowRight: idx + stepSize, ArrowLeft: idx - stepSize, Home: 0, End: n - 1 };
      if (e.key in moves) { e.preventDefault(); cancelAnimationFrame(raf); place(moves[e.key]); }
    });
    window.addEventListener('resize', () => place(idx));

    const story = stage.closest('[data-story]');
    if (story && !reduceMotion) {
      scrollStory(story, { base, place, lens, read, n, dates: s.dates, cancel: () => cancelAnimationFrame(raf) });
      return;
    }

    // Without a story section: lines draw, then the lens settles on the 2020 crash.
    if (reduceMotion) {
      place(rest);
    } else {
      const t0 = performance.now();
      const sweep = (now) => {
        const t = Math.min(1, (now - t0) / 1600);
        base.sweep(1 - Math.pow(1 - t, 3));
        if (t < 1) requestAnimationFrame(sweep);
      };
      base.sweep(0);
      requestAnimationFrame(sweep);
      place(0);
      lens.style.opacity = '0';
      read.style.opacity = '0';
      setTimeout(() => {
        lens.style.transition = read.style.transition = 'opacity 400ms ease';
        lens.style.opacity = read.style.opacity = '1';
        glideTo(rest, 2200);
      }, 1500);
    }
  }

  // ---------- Scroll-scrubbed story (Apple-style: position drives the animation) ----------
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  // Piecewise path through [progress, monthIndex] keyframes; flat segments are the pauses.
  function keyframeIndex(frames, p) {
    if (p <= frames[0][0]) return frames[0][1];
    for (let k = 1; k < frames.length; k += 1) {
      const [p1, i1] = frames[k];
      const [p0, i0] = frames[k - 1];
      if (p <= p1) return i0 + (i1 - i0) * smooth((p - p0) / (p1 - p0));
    }
    return frames[frames.length - 1][1];
  }

  function scrollStory(story, { base, place, lens, read, n, dates, cancel }) {
    story.classList.add('is-scrubbed');
    const steps = [...story.querySelectorAll('[data-step]')];
    const at = (ym) => Math.max(0, dates.indexOf(ym));
    // [scroll progress, month index]: draw, hold at 2010, glide to the glut, hold, crash, hold, finish.
    const frames = [
      [0.18, 0], [0.26, 0],
      [0.42, at('2016-02')], [0.5, at('2016-02')],
      [0.64, at('2020-04')], [0.74, at('2020-04')],
      [0.9, n - 1], [1, n - 1],
    ];
    const stepFor = (p) => (p < 0.34 ? 0 : p < 0.57 ? 1 : p < 0.82 ? 2 : 3);
    // Two modes: the scroll drives the lens (story), or the visitor does (hover, drag, keys).
    let manual = false, manualFromY = 0, ticking = false, lastStep = -1;
    const stage = base.parentElement;
    const fill = story.querySelector('.story-progress .fill');
    lens.style.opacity = read.style.opacity = '1'; // the lens is always there to be grabbed

    function frame() {
      ticking = false;
      const rect = story.getBoundingClientRect();
      const travel = rect.height - window.innerHeight;
      const p = clamp01(-rect.top / (travel || 1));
      const step = stepFor(p);
      if (fill) fill.style.transform = `scaleX(${p})`;
      if (step !== lastStep) {
        steps.forEach((el, k) => el.classList.toggle('is-active', k === step));
        lastStep = step;
      }
      if (manual) return;
      // Story mode: the bright line is drawn up to the lens, so history unfolds as you scroll.
      const i = keyframeIndex(frames, p);
      place(i);
      base.sweep(i / (n - 1));
    }
    const request = () => { if (!ticking) { ticking = true; requestAnimationFrame(frame); } };

    function takeOver() {
      if (!manual) { manual = true; manualFromY = window.scrollY; }
      cancel();
      base.sweep(1); // show the whole series while exploring by hand
    }
    function release() { manual = false; request(); }

    ['pointermove', 'pointerdown', 'keydown', 'focus'].forEach((t) => stage.addEventListener(t, takeOver));
    stage.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') release(); });
    stage.addEventListener('blur', release);
    // A deliberate scroll hands control back to the story; small jitters from a drag do not.
    window.addEventListener('scroll', () => {
      if (manual && Math.abs(window.scrollY - manualFromY) > 24) release();
      else request();
    }, { passive: true });
    window.addEventListener('resize', request);
    frame();
  }

  // ---------- Case-study charts ----------
  function dataTable(host, headers, rows) {
    const details = document.createElement('details');
    details.className = 'data';
    const summary = document.createElement('summary');
    summary.textContent = 'Show the data';
    const table = document.createElement('table');
    const head = table.createTHead().insertRow();
    headers.forEach((h) => { const th = document.createElement('th'); th.textContent = h; head.appendChild(th); });
    const body = table.createTBody();
    rows.forEach((r) => { const tr = body.insertRow(); r.forEach((c) => { tr.insertCell().textContent = c; }); });
    details.append(summary, table);
    host.after(details);
  }

  const INIT = {
    'hero-lens': heroLens,
    'oil-lines'(host) {
      const s = Charts.readData('oil').series;
      Charts.lineChart(host, {
        dates: s.dates,
        ticks: [50, 100, 150, 200],
        fmt: (v) => String(Math.round(v)),
        series: [
          { label: 'Crude oil', values: s.oil, color: 'var(--paper)', usd: s.oil_usd },
          { label: 'ExxonMobil', values: s.xom, color: 'var(--signal)', usd: s.xom_usd },
          { label: 'OPEC output', values: s.opec, color: 'var(--graphite)', width: 1.5 },
        ],
        tipFmt: (series, i) => (series.usd ? `${series.label}: $${series.usd[i].toFixed(2)}` : `${series.label}: ${series.values[i]} (index)`),
      });
      dataTable(host, ['Month', 'Oil $/bbl', 'XOM $', 'OPEC index'],
        s.dates.map((m, i) => [m, s.oil_usd[i].toFixed(2), s.xom_usd[i].toFixed(2), s.opec[i]]));
    },
    'oil-returns'(host) {
      const r = Charts.readData('oil').reported.return_corr;
      Charts.barChart(host, [
        { label: 'Oil price', value: r.oil }, { label: 'OPEC output', value: r.opec }, { label: 'Capital spending', value: r.capex },
      ], { min: -0.3, max: 0.3, zero: true, fmt: (v) => fmtSigned(v) });
    },
    'oil-regime'(host) {
      const r = Charts.readData('oil').reported;
      const chart = Charts.barChart(host, [
        { label: 'Low oil prices', value: r.capex_low_bn },
        { label: 'Medium oil prices', value: r.capex_medium_bn },
        { label: 'High oil prices', value: r.capex_high_bn },
      ], { max: 20, fmt: (v) => `$${v.toFixed(2)}B` });
      chart.highlight(2);
    },
    'oil-lag'(host) {
      const lags = Charts.readData('oil').reported.lag_corr;
      const chart = Charts.barChart(host, lags.map((v, i) => ({ label: `${i + 1}-month lag`, value: v })), { max: 0.4, fmt: (v) => v.toFixed(3) });
      const input = document.getElementById(host.dataset.control);
      const out = document.getElementById(host.dataset.output);
      const update = () => { const i = Number(input.value) - 1; chart.highlight(i); out.textContent = lags[i].toFixed(3); };
      input.addEventListener('input', update);
      update();
    },
    'gas-scatter'(host) {
      const d = Charts.readData('gasoline');
      const chart = Charts.morphScatter(host, {
        sets: d.points,
        slopes: { pooled: d.models.pooled.price, fe: d.models.fe.price },
        ticks: { x: [-1, -0.5, 0, 0.5, 1], y: [-0.8, -0.4, 0, 0.4, 0.8] },
      });
      const out = document.getElementById(host.dataset.output);
      const buttons = document.querySelectorAll(`[data-target="${host.id}"]`);
      buttons.forEach((b) => b.addEventListener('click', () => {
        buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        chart.show(b.dataset.mode);
        out.textContent = fmtSigned(d.models[b.dataset.mode].price);
      }));
    },
    'gas-coefs'(host) {
      const m = Charts.readData('gasoline').models;
      const chart = Charts.barChart(host, ['pooled', 're', 'fe'].map((k) => ({ label: m[k].label, value: m[k].price })),
        { min: -1, max: 0.1, zero: true, fmt: (v) => fmtSigned(v) });
      chart.highlight(2);
    },
    // Data-driven charts: <div data-chart="spec" data-src="file" data-key="key">
    spec(host) {
      const spec = Charts.readData(host.dataset.src)[host.dataset.key];
      if (!spec) throw new Error(`No "${host.dataset.key}" in ${host.dataset.src}.json`);
      if (spec.type === 'ci') return Charts.ciPlot(host, spec.rows, spec.options);
      if (spec.type !== 'bars') throw new Error(`Unknown chart type "${spec.type}"`);
      const chart = Charts.barChart(host, spec.items, spec.options);
      if (spec.highlight !== undefined) chart.highlight(spec.highlight);
      return chart;
    },
  };

  document.querySelectorAll('[data-chart]').forEach((host) => {
    const init = INIT[host.dataset.chart];
    if (!init) return;
    try {
      init(host);
    } catch (err) {
      host.textContent = 'This chart could not load. Its figures are listed in the caption.';
      console.error(`[chart ${host.dataset.chart}]`, err);
    }
  });

  // ---------- Project filters on /work/ ----------
  const filterBar = document.querySelector('[data-filters]');
  if (filterBar) {
    const items = [...document.querySelectorAll('[data-tags]')];
    const status = document.getElementById('filter-status');
    filterBar.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-filter]');
      if (!btn) return;
      filterBar.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
      const tag = btn.dataset.filter;
      let shown = 0;
      items.forEach((it) => {
        const match = tag === 'all' || it.dataset.tags.split(' ').includes(tag);
        it.hidden = !match;
        if (match) shown += 1;
      });
      if (status) status.textContent = tag === 'all' ? '' : `${shown} shown`;
    });
  }
})();
