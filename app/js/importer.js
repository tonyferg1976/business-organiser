/* Reads a Stripe payments export (.csv) and turns each successful payment into an order. Global: IMPORTER */
(function () {
  /** RFC 4180-style CSV parser (quotes, commas and new lines inside quotes). */
  function parseCSV(text) {
    const rows = []; let row = [], cell = '', q = false;
    const t = String(text || '').replace(/^﻿/, '');
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) {
        if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
        else cell += c;
      } else if (c === '"') q = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter((r) => r.some((x) => String(x).trim() !== ''));
  }

  function toDate(v) {
    const s = String(v || '').trim();
    const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    const au = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); // dd/mm/yyyy
    if (au) return au[3] + '-' + au[2].padStart(2, '0') + '-' + au[1].padStart(2, '0');
    const t = Date.parse(s);
    return Number.isFinite(t) ? U.iso(new Date(t)) : U.offset(0);
  }

  /** Match Stripe's column names loosely, since exports differ by report type. */
  function columns(head) {
    const h = head.map((x) => String(x).trim().toLowerCase());
    const find = (...tests) => { for (const t of tests) { const i = h.findIndex((x) => typeof t === 'string' ? x === t : t.test(x)); if (i >= 0) return i; } return -1; };
    return {
      id: find('id', 'payment intent id', 'payment_intent', 'checkout session id', /^charge id$/),
      date: find('created date (utc)', 'created (utc)', 'created', /created/, /date/),
      amount: find('amount', 'amount total', 'total', 'converted amount', /amount/),
      refunded: find('amount refunded', /refunded/),
      status: find('status', /status/),
      email: find('customer email', 'email', /email/),
      name: find('customer name', 'card name', 'name', 'customer description', /name/),
      description: find('description', 'product', 'line items', 'payment link', /description|product/),
      phone: find('customer phone', /phone/),
      currency: find('currency')
    };
  }

  function stripe(d, text) {
    const rows = parseCSV(text);
    if (rows.length < 2) throw new Error('That file has no payments in it.');
    const c = columns(rows[0]);
    if (c.amount < 0 || c.date < 0) throw new Error('This does not look like a Stripe payments export (no amount or date column).');
    const seen = new Set(d.orders.map((o) => o.externalId).filter(Boolean));
    const live = d.products.filter((p) => p.online === 'Yes').sort((a, b) => b.name.length - a.name.length);
    let num = parseInt(String(nextNumber(d.orders, 'number', 'ORD-', 1001)).replace(/\D/g, ''), 10);
    const out = []; let dupes = 0, skipped = 0;
    rows.slice(1).forEach((r) => {
      const get = (i) => (i >= 0 ? String(r[i] || '').trim() : '');
      const status = get(c.status).toLowerCase();
      if (status && /fail|cancel|incomplete|requires|pending|blocked/.test(status)) { skipped++; return; }
      const amount = parseFloat(get(c.amount).replace(/[^0-9.\-]/g, ''));
      if (!(amount > 0)) { skipped++; return; }
      const ext = get(c.id);
      if (ext && seen.has(ext)) { dupes++; return; }
      if (ext) seen.add(ext);
      const desc = get(c.description);
      const prod = live.find((p) => desc.toLowerCase().includes(p.name.toLowerCase()));
      const refunded = parseFloat(get(c.refunded).replace(/[^0-9.\-]/g, '')) || 0;
      const email = get(c.email);
      const name = get(c.name) || (email ? email.split('@')[0] : 'Stripe customer');
      const fulfil = !prod ? 'Ship' : prod.type === 'Physical product' ? 'Ship' : prod.type === 'Digital product' ? 'Digital delivery' : 'Book service';
      out.push({
        number: 'ORD-' + (num++), date: toDate(get(c.date)), customerName: name, email, phone: get(c.phone), channel: 'Online store',
        productId: prod ? prod.id : '', qty: 1, total: Math.round(amount * 100) / 100, discountCode: '',
        status: refunded >= amount || /refund/.test(status) ? 'Refunded' : fulfil === 'Digital delivery' ? 'Fulfilled' : 'Paid',
        fulfilment: fulfil, externalId: ext, notes: desc && !prod ? 'Stripe: ' + desc : ''
      });
    });
    return { rows: out, dupes, skipped };
  }

  (typeof window !== 'undefined' ? window : globalThis).IMPORTER = { parseCSV, stripe };
})();
