/* Shared helpers. Loaded first; everything hangs off the global U. */
(function () {
  const DAY = 864e5;
  const pad = (n) => String(n).padStart(2, '0');

  const U = {
    today() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; },
    iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); },
    parse(s) {
      if (!s) return null;
      const [y, m, d] = String(s).split('-').map(Number);
      if (!y || !m || !d) return null;
      return new Date(y, m - 1, d);
    },
    addDays(d, n) { const x = new Date(d); x.setDate(x.getDate() + n); return x; },
    offset(n) { return U.iso(U.addDays(U.today(), n)); },
    daysBetween(a, b) { return Math.round((b - a) / DAY); },
    /** Days from today until the date (negative = in the past). null if no date. */
    until(s) { const d = U.parse(s); return d ? U.daysBetween(U.today(), d) : null; },
    inRange(s, start, end) { return !!s && s >= start && s <= end; },
    monthStart(offsetMonths) {
      const t = U.today();
      return new Date(t.getFullYear(), t.getMonth() + (offsetMonths || 0), 1);
    },
    monthEnd(offsetMonths) {
      const t = U.today();
      return new Date(t.getFullYear(), t.getMonth() + (offsetMonths || 0) + 1, 0);
    },
    monthLabel(d) { return d.toLocaleDateString('en-AU', { month: 'short' }); },
    fmtDate(s) {
      const d = U.parse(s);
      return d ? d.toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
    },
    fmtLongToday() {
      return U.today().toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
    },
    money(v, opts) {
      const n = Number(v) || 0;
      const o = opts || {};
      if (o.compact && Math.abs(n) >= 1000) {
        const k = n / 1000;
        return (n < 0 ? '−$' : '$') + Math.abs(k).toFixed(Math.abs(k) >= 100 ? 0 : 1) + 'k';
      }
      const s = Math.abs(n).toLocaleString('en-AU', { maximumFractionDigits: o.cents ? 2 : 0, minimumFractionDigits: o.cents ? 2 : 0 });
      return (n < 0 ? '−$' : '$') + s;
    },
    pct(v, dp) { return (Number.isFinite(v) ? v : 0).toFixed(dp == null ? 0 : dp) + '%'; },
    num(v) { return (Number(v) || 0).toLocaleString('en-AU'); },
    esc(s) {
      return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },
    uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); },
    clamp(v, lo, hi) { return Math.max(lo == null ? 0 : lo, Math.min(hi == null ? 100 : hi, v)); },
    sum(arr, fn) { return arr.reduce((t, x) => t + (Number(fn ? fn(x) : x) || 0), 0); },
    /** Small seeded random generator so sample data is the same every reset. */
    rng(seed) {
      let a = seed >>> 0;
      return function () {
        a |= 0; a = (a + 0x6D2B79F5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }
  };

  (typeof window !== 'undefined' ? window : globalThis).U = U;
})();
