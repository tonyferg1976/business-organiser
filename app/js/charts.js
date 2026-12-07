/* Small SVG chart helpers. Global: CH */
(function () {
  const ACCENT = '#0F766E', WARN = '#B45309', GRID = '#E3E6EB', MUTED = '#5B6472';

  function ring(score, size) {
    const s = size || 140, r = s * 0.4, c = 2 * Math.PI * r, v = U.clamp(score);
    const col = v >= 75 ? ACCENT : v >= 60 ? '#D97706' : '#B91C1C';
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" role="img" aria-label="Business Health Score ' + v + ' out of 100">' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="#E6F4F1" stroke-width="' + s * 0.1 + '"/>' +
      '<circle cx="' + s / 2 + '" cy="' + s / 2 + '" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="' + s * 0.1 + '" stroke-linecap="round" stroke-dasharray="' + (c * v / 100).toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + s / 2 + ' ' + s / 2 + ')"/>' +
      '<text x="' + s / 2 + '" y="' + (s / 2 + s * 0.08) + '" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="' + s * 0.26 + '" font-weight="700" fill="#111827">' + v + '</text>' +
      '<text x="' + s / 2 + '" y="' + (s / 2 + s * 0.23) + '" text-anchor="middle" font-size="' + Math.max(11, s * 0.085) + '" fill="' + MUTED + '">out of 100</text></svg>';
  }

  /** Line of balances with an optional dashed threshold. */
  function line(points, opts) {
    const o = opts || {};
    const W = o.width || 900, H = o.height || 260, padL = o.compact ? 8 : 64, padR = 16, padT = 16, padB = o.compact ? 10 : 34;
    const vals = points.concat(o.threshold != null ? [o.threshold] : []);
    let lo = Math.min(...vals), hi = Math.max(...vals);
    const span = hi - lo || 1; lo -= span * 0.12; hi += span * 0.12;
    const X = (i) => padL + i * (W - padL - padR) / (points.length - 1);
    const Y = (v) => padT + (hi - v) / (hi - lo) * (H - padT - padB);
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" height="' + (o.cssHeight || H) + '" preserveAspectRatio="none" role="img" aria-label="' + U.esc(o.label || 'Chart') + '">';
    if (!o.compact) {
      for (let k = 0; k <= 3; k++) {
        const v = lo + (hi - lo) * k / 3, y = Y(v);
        svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y + '" y2="' + y + '" stroke="' + GRID + '"/>';
        svg += '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" font-size="12" fill="' + MUTED + '">' + U.money(v, { compact: true }) + '</text>';
      }
      (o.xLabels || []).forEach((lab, i) => { if (lab) svg += '<text x="' + X(i) + '" y="' + (H - 10) + '" text-anchor="middle" font-size="12" fill="' + MUTED + '">' + U.esc(lab) + '</text>'; });
    }
    if (o.threshold != null) {
      svg += '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + Y(o.threshold) + '" y2="' + Y(o.threshold) + '" stroke="' + WARN + '" stroke-width="1.5" stroke-dasharray="6 6"/>';
      if (!o.compact) svg += '<text x="' + (W - padR) + '" y="' + (Y(o.threshold) - 6) + '" text-anchor="end" font-size="12" fill="#92400E">Buffer ' + U.money(o.threshold, { compact: true }) + '</text>';
    }
    svg += '<polyline points="' + points.map((v, i) => X(i).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ') + '" fill="none" stroke="' + ACCENT + '" stroke-width="' + (o.compact ? 3 : 3.5) + '" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>';
    if (o.markMin) {
      const mi = points.indexOf(Math.min(...points));
      svg += '<circle cx="' + X(mi) + '" cy="' + Y(points[mi]) + '" r="6" fill="' + (o.threshold != null && points[mi] < o.threshold ? '#B91C1C' : WARN) + '"/>';
    }
    return svg + '</svg>';
  }

  /** Vertical bars for a few periods. items: [{label, value, current}] */
  function bars(items, opts) {
    const o = opts || {};
    const max = Math.max(1, ...items.map((i) => i.value), o.target || 0);
    let html = '<div class="bars" role="img" aria-label="' + U.esc(o.label || 'Bar chart') + '">';
    items.forEach((i) => {
      html += '<div class="bar-col"><span class="bar-val">' + U.money(i.value, { compact: true }) + '</span><div class="bar-track">' +
        (o.target ? '<div class="bar-target" style="bottom:' + (o.target / max * 100) + '%"></div>' : '') +
        '<div class="bar-fill' + (i.current ? ' current' : '') + '" style="height:' + (i.value / max * 100) + '%"></div></div><span class="bar-lab">' + U.esc(i.label) + '</span></div>';
    });
    return html + '</div>' + (o.target ? '<p class="sub small">Dashed line: monthly target ' + U.money(o.target, { compact: true }) + '. The current month is still in progress.</p>' : '');
  }

  /** Horizontal bars with a label and value. rows: [{label, value, display, warn}] */
  function hbars(rows, opts) {
    const o = opts || {};
    const max = Math.max(1, ...rows.map((r) => r.value), o.max || 0);
    return rows.map((r) => '<div class="hbar"><span>' + U.esc(r.label) + '</span><div class="track"><div style="width:' + (Math.max(0, r.value) / max * 100) + '%;background:' + (r.warn ? '#D97706' : ACCENT) + '"></div></div><span class="v">' + (r.display != null ? r.display : U.num(r.value)) + '</span></div>').join('');
  }

  (typeof window !== 'undefined' ? window : globalThis).CH = { ring, line, bars, hbars };
})();
