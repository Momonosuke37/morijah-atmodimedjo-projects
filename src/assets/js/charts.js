// Small SVG chart helpers. No dependencies. Exposed as window.Charts.
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function el(name, attrs = {}, parent) {
    const node = document.createElementNS(NS, name);
    Object.entries(attrs).forEach(([k, v]) => node.setAttribute(k, String(v)));
    if (parent) parent.appendChild(node);
    return node;
  }

  const scale = (d0, d1, r0, r1) => (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
  const extent = (arr) => [Math.min(...arr), Math.max(...arr)];

  function readData(name) {
    const node = document.getElementById(`data-${name}`);
    if (!node) throw new Error(`Chart data "${name}" missing from page`);
    return JSON.parse(node.textContent);
  }

  function makeTooltip(container) {
    const tip = document.createElement('div');
    tip.className = 'tooltip';
    tip.setAttribute('aria-hidden', 'true');
    container.appendChild(tip);
    return {
      show(x, y, lines) {
        tip.replaceChildren(...lines.map((t) => Object.assign(document.createElement('div'), { textContent: t })));
        tip.style.left = `${x}px`;
        tip.style.top = `${y}px`;
        tip.classList.add('is-on');
      },
      hide() { tip.classList.remove('is-on'); },
    };
  }

  function yAxis(svg, ticks, y, x0, x1, fmt) {
    const g = el('g', { class: 'axis grid' }, svg);
    ticks.forEach((t) => {
      el('line', { x1: x0, x2: x1, y1: y(t), y2: y(t) }, g);
      el('text', { x: x0 - 8, y: y(t) + 4, 'text-anchor': 'end' }, g).textContent = fmt(t);
    });
  }

  // Multi-series line chart with a keyboard- and pointer-driven crosshair.
  function lineChart(container, { dates, series, ticks, fmt = (v) => v, tipFmt }) {
    const W = 720, H = 300, m = { t: 12, r: 12, b: 28, l: 44 };
    const all = series.flatMap((s) => s.values);
    const [lo, hi] = extent([...all, ...ticks]);
    const x = scale(0, dates.length - 1, m.l, W - m.r);
    const y = scale(lo, hi, H - m.b, m.t);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, focusable: 'false', 'aria-hidden': 'true' }, container);
    yAxis(svg, ticks, y, m.l, W - m.r, fmt);

    const years = el('g', { class: 'axis' }, svg);
    dates.forEach((d, i) => {
      if (d.endsWith('-01') && Number(d.slice(0, 4)) % 2 === 0) {
        el('text', { x: x(i), y: H - 8, 'text-anchor': 'middle' }, years).textContent = d.slice(0, 4);
      }
    });

    series.forEach((s) => {
      const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
      el('path', { d, fill: 'none', stroke: s.color, 'stroke-width': s.width || 2, 'stroke-linejoin': 'round' }, svg);
    });

    const cross = el('line', { y1: m.t, y2: H - m.b, stroke: 'var(--muted)', 'stroke-dasharray': '2 4', opacity: 0 }, svg);
    const dots = series.map((s) => el('circle', { r: 4, fill: s.color, opacity: 0 }, svg));
    const tip = makeTooltip(container);
    let idx = dates.length - 1;

    function focusAt(i) {
      idx = Math.max(0, Math.min(dates.length - 1, i));
      const px = x(idx);
      cross.setAttribute('x1', px); cross.setAttribute('x2', px); cross.setAttribute('opacity', 1);
      dots.forEach((dot, k) => { dot.setAttribute('cx', px); dot.setAttribute('cy', y(series[k].values[idx])); dot.setAttribute('opacity', 1); });
      const box = svg.getBoundingClientRect();
      const k = box.width / W;
      const topY = Math.min(...series.map((s) => y(s.values[idx])));
      tip.show(px * k, topY * k, [dates[idx], ...series.map((s) => (tipFmt ? tipFmt(s, idx) : `${s.label}: ${fmt(s.values[idx])}`))]);
    }
    function clear() { cross.setAttribute('opacity', 0); dots.forEach((d) => d.setAttribute('opacity', 0)); tip.hide(); }

    container.addEventListener('pointermove', (e) => {
      const box = svg.getBoundingClientRect();
      const px = ((e.clientX - box.left) / box.width) * W;
      focusAt(Math.round(((px - m.l) / (W - m.l - m.r)) * (dates.length - 1)));
    });
    container.addEventListener('pointerleave', clear);
    container.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 12 : 1;
      if (e.key === 'ArrowRight') { focusAt(idx + step); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { focusAt(idx - step); e.preventDefault(); }
      if (e.key === 'Escape') clear();
    });
    container.addEventListener('blur', clear);
  }

  // Horizontal bar chart. items: [{label, value, note?}]. Returns {highlight(i)}.
  function barChart(container, items, { min = 0, max, fmt = (v) => v, zero = false } = {}) {
    const rowH = 44, W = 720, labelW = 170, H = items.length * rowH + 8;
    const top = max ?? Math.max(...items.map((d) => d.value));
    const x = scale(min, top, labelW, W - 70);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, container);
    if (zero) el('line', { class: 'zero', x1: x(0), x2: x(0), y1: 0, y2: H }, svg);
    const bars = items.map((d, i) => {
      const yTop = i * rowH + 8;
      const lbl = el('text', { x: 0, y: yTop + 20, fill: 'var(--text)', 'font-size': 13 }, svg);
      lbl.textContent = d.label;
      const x0 = x(Math.min(0, d.value)), x1 = x(Math.max(0, d.value));
      const rect = el('rect', { x: x0, y: yTop + 8, height: 18, rx: 9, width: Math.max(x1 - x0, 2), fill: 'var(--line)' }, svg);
      const val = el('text', { x: x1 + 8, y: yTop + 22, fill: 'var(--muted)', 'font-size': 13, 'font-weight': 600 }, svg);
      val.textContent = d.display ?? fmt(d.value);
      return { rect, val };
    });
    function highlight(active) {
      bars.forEach(({ rect, val }, i) => {
        const on = Array.isArray(active) ? active.includes(i) : i === active;
        rect.setAttribute('fill', on ? 'var(--accent)' : 'var(--line)');
        val.setAttribute('fill', on ? 'var(--accent)' : 'var(--muted)');
      });
    }
    return { highlight };
  }

  // Added-variable scatter that morphs between two point sets, with fitted line.
  function morphScatter(container, { sets, slopes, ticks }) {
    const W = 720, H = 340, m = { t: 12, r: 12, b: 34, l: 44 };
    const xs = Object.values(sets).flatMap((p) => p.map((d) => d[0]));
    const ys = Object.values(sets).flatMap((p) => p.map((d) => d[1]));
    const xr = Math.max(...xs.map(Math.abs)), yr = Math.max(...ys.map(Math.abs));
    const x = scale(-xr, xr, m.l, W - m.r), y = scale(-yr, yr, H - m.b, m.t);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, container);
    yAxis(svg, ticks.y, y, m.l, W - m.r, (v) => v.toFixed(1));
    const xa = el('g', { class: 'axis' }, svg);
    ticks.x.forEach((t) => { el('text', { x: x(t), y: H - 14, 'text-anchor': 'middle' }, xa).textContent = t.toFixed(1); });
    el('text', { x: W - m.r, y: H - 1, 'text-anchor': 'end', class: 'axis' }, xa).textContent = 'price, adjusted';

    const clipId = `clip-${container.id || 'scatter'}`;
    const clip = el('clipPath', { id: clipId }, el('defs', {}, svg));
    el('rect', { x: m.l, y: m.t, width: W - m.l - m.r, height: H - m.t - m.b }, clip);
    const plot = el('g', { 'clip-path': `url(#${clipId})` }, svg);

    const first = Object.keys(sets)[0];
    const dots = sets[first].map(([a, b]) => el('circle', { cx: x(a), cy: y(b), r: 3, fill: 'var(--accent-2)', 'fill-opacity': 0.55 }, plot));
    const line = el('line', { stroke: 'var(--accent)', 'stroke-width': 3, 'stroke-linecap': 'round' }, plot);
    let current = first, raf = 0;

    function lineFor(slope) { return { x1: x(-xr), y1: y(-xr * slope), x2: x(xr), y2: y(xr * slope) }; }

    function show(key) {
      const from = sets[current].map(([a, b], i) => [a, b, i]);
      const to = sets[key];
      const l0 = lineFor(slopes[current]), l1 = lineFor(slopes[key]);
      current = key;
      cancelAnimationFrame(raf);
      const t0 = performance.now(), dur = reduceMotion ? 0 : 900;
      const ease = (t) => 1 - Math.pow(1 - t, 3);
      const frame = (now) => {
        const t = dur ? ease(Math.min(1, (now - t0) / dur)) : 1;
        from.forEach(([a, b, i]) => {
          dots[i].setAttribute('cx', x(a + (to[i][0] - a) * t));
          dots[i].setAttribute('cy', y(b + (to[i][1] - b) * t));
        });
        Object.keys(l0).forEach((k) => line.setAttribute(k, l0[k] + (l1[k] - l0[k]) * t));
        if (t < 1) raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    }
    Object.entries(lineFor(slopes[first])).forEach(([k, v]) => line.setAttribute(k, v));
    return { show };
  }

  // Coefficient plot: point estimate with 95% confidence interval per row.
  // rows: [{label, est, lo, hi, display}]
  function ciPlot(container, rows, { min, max, ticks }) {
    const rowH = 46, W = 720, labelW = 170, H = rows.length * rowH + 34;
    const x = scale(min, max, labelW, W - 90);
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true', focusable: 'false' }, container);
    const axis = el('g', { class: 'axis grid' }, svg);
    ticks.forEach((t) => {
      el('line', { x1: x(t), x2: x(t), y1: 0, y2: H - 26 }, axis);
      el('text', { x: x(t), y: H - 8, 'text-anchor': 'middle' }, axis).textContent = String(t);
    });
    el('line', { class: 'zero', x1: x(0), x2: x(0), y1: 0, y2: H - 26 }, svg);
    rows.forEach((r, i) => {
      const cy = i * rowH + 22;
      el('text', { x: 0, y: cy + 5, fill: 'var(--text)', 'font-size': 13 }, svg).textContent = r.label;
      el('line', { x1: x(r.lo), x2: x(r.hi), y1: cy, y2: cy, stroke: 'var(--accent-2)', 'stroke-width': 3, 'stroke-linecap': 'round', opacity: 0.6 }, svg);
      el('circle', { cx: x(r.est), cy, r: 7, fill: 'var(--accent)' }, svg);
      el('text', { x: W - 80, y: cy + 5, fill: 'var(--muted)', 'font-size': 13, 'font-weight': 600 }, svg).textContent = r.display;
    });
  }

  window.Charts = Object.freeze({ readData, lineChart, barChart, morphScatter, ciPlot });
})();
