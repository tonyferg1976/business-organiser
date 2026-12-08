/* The data held in memory while signed in, plus the rules that keep records in step.
   Saving goes through VAULT (encrypted) when signed in. Global: STORE */
(function () {
  const G = typeof window !== 'undefined' ? window : globalThis;
  let data = null;
  const listeners = [];
  let onSaveError = null;

  /** Fill gaps in older saved data so every screen has what it needs. */
  function normalise(d) {
    d = d || {};
    const def = SEED.defaults();
    COLLECTIONS.forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    d.meta = d.meta || {}; d.meta.alerts = d.meta.alerts || {};
    const own = d.settings || {};
    d.settings = Object.assign({}, def.settings, own);
    d.settings.weights = Object.assign({}, def.settings.weights, own.weights || {});
    d.site = Object.assign({}, def.site, d.site || {});
    // Version 1 products used "Product"/"Service" and had no online fields
    d.products.forEach((p) => {
      if (p.type === 'Product') p.type = 'Physical product';
      if (!KINDS.includes(p.type)) p.type = 'Service';
      if (!p.online) p.online = 'No';
    });
    d.version = 2;
    return d;
  }

  function init(d) { data = normalise(d); listeners.forEach((fn) => fn(data)); return data; }
  function get() { return data; }
  function clear() { data = null; }

  function save() {
    if (G.VAULT && VAULT.isUnlocked()) {
      VAULT.write(data).catch((err) => { if (onSaveError) onSaveError(err); });
    }
    listeners.forEach((fn) => fn(data));
  }

  /* ---------- Rules that run whenever a record is saved ---------- */
  const PAID = ['Paid', 'Fulfilled'];
  const HOOKS = {
    invoices(rec, before, d) { linkPayment(d, rec, 'invoiceId', rec.status === 'Paid', rec.paidDate || U.offset(0), 'Income', 'Sales', 'Payment ' + rec.number, rec.amount); if (rec.status === 'Paid' && !rec.paidDate) rec.paidDate = U.offset(0); if (rec.status !== 'Paid') delete rec.paidDate; },
    bills(rec, before, d) { linkPayment(d, rec, 'billId', rec.status === 'Paid', rec.paidDate || U.offset(0), 'Expense', rec.category || 'Other expense', rec.supplier, rec.amount); if (rec.status === 'Paid' && !rec.paidDate) rec.paidDate = U.offset(0); if (rec.status !== 'Paid') delete rec.paidDate; },
    jobs(rec) {
      if (rec.status === 'Done' && !rec.completedDate) rec.completedDate = U.offset(0);
      if (rec.status !== 'Done') delete rec.completedDate;
    },
    compliance(rec, before, d) {
      const justDone = rec.status === 'Done' && (!before || before.status !== 'Done');
      if (justDone && rec.recurrence && rec.recurrence !== 'None' && rec.dueDate) {
        const due = U.parse(rec.dueDate);
        const months = { Monthly: 1, Quarterly: 3, Yearly: 12 }[rec.recurrence];
        const next = new Date(due.getFullYear(), due.getMonth() + months, due.getDate());
        d.compliance.push(Object.assign({}, rec, { id: U.uid(), status: 'Open', dueDate: U.iso(next) }));
        return 'Done. The next one is due ' + U.fmtDate(U.iso(next)) + '.';
      }
    },
    orders(rec, before, d) {
      const prod = d.products.find((p) => p.id === rec.productId);
      rec.qty = Math.max(1, Number(rec.qty) || 1);
      if (!(Number(rec.total) > 0) && prod) rec.total = Math.round((Number(prod.price) || 0) * rec.qty * 100) / 100;
      if (rec.status === 'Fulfilled' && !rec.fulfilledDate) rec.fulfilledDate = U.offset(0);
      if (rec.status !== 'Fulfilled') delete rec.fulfilledDate;
      const paid = PAID.includes(rec.status);
      linkPayment(d, rec, 'orderId', paid, rec.date, 'Income', 'Sales', 'Online order ' + rec.number, rec.total);
      // Stock: take physical items out once when paid, put them back if refunded or cancelled
      const msgs = [];
      const applied = Number(rec.stockApplied) || 0;
      const want = paid && prod && prod.type === 'Physical product' ? rec.qty : 0;
      const changed = !!before && before.productId !== rec.productId;
      const beforeProd = changed ? d.products.find((p) => p.id === before.productId) : null;
      if (beforeProd && applied && beforeProd.type === 'Physical product') beforeProd.stockQty = (Number(beforeProd.stockQty) || 0) + applied;
      const base = changed ? 0 : applied;
      if (prod && prod.type === 'Physical product' && want !== base) {
        prod.stockQty = (Number(prod.stockQty) || 0) - (want - base);
        if (want - base > 0 && prod.stockQty <= 0) msgs.push(prod.name + ' is now out of stock online.');
        else if (want - base < 0) msgs.push((base - want) + ' × ' + prod.name + ' put back into stock.');
      }
      if (want) rec.stockApplied = want; else delete rec.stockApplied;
      return msgs.join(' ') || undefined;
    },
    pages(rec) {
      if (!rec.slug) rec.slug = rec.title;
      rec.slug = String(rec.slug).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'page';
    },
    discounts(rec) { rec.code = String(rec.code || '').trim().toUpperCase().replace(/\s+/g, ''); }
  };

  // Paid invoices, bills and orders create a matching bank transaction (and remove it if un-paid).
  function linkPayment(d, rec, linkKey, paid, date, type, category, description, amount) {
    const existing = d.transactions.find((t) => t[linkKey] === rec.id);
    if (paid) {
      const tx = existing || { id: U.uid(), [linkKey]: rec.id };
      Object.assign(tx, { date, type, category, description, amount: Number(amount) || 0 });
      if (!existing) d.transactions.push(tx);
    } else if (existing) d.transactions = d.transactions.filter((t) => t !== existing);
  }

  function clean(coll, rec) {
    SCHEMA[coll].fields.forEach((f) => {
      if (['money', 'number'].includes(f.type)) {
        if (rec[f.key] === '' || rec[f.key] == null) rec[f.key] = f.type === 'money' ? 0 : '';
        else rec[f.key] = Number(rec[f.key]);
      }
    });
    return rec;
  }

  /** Insert or update. Returns a message from any rule (or undefined). */
  function upsert(coll, rec) {
    const d = get();
    rec = clean(coll, Object.assign({}, rec));
    const idx = rec.id ? d[coll].findIndex((x) => x.id === rec.id) : -1;
    const before = idx >= 0 ? Object.assign({}, d[coll][idx]) : null;
    if (!rec.id) rec.id = U.uid();
    const msg = HOOKS[coll] ? HOOKS[coll](rec, before, d) : undefined;
    const at = d[coll].findIndex((x) => x.id === rec.id);
    if (at >= 0) d[coll][at] = rec; else d[coll].push(rec);
    save();
    return msg;
  }

  function remove(coll, id) {
    const d = get();
    const rec = d[coll].find((x) => x.id === id);
    d[coll] = d[coll].filter((x) => x.id !== id);
    const unlink = { invoices: 'invoiceId', bills: 'billId', orders: 'orderId' }[coll];
    if (unlink) d.transactions = d.transactions.filter((t) => t[unlink] !== id);
    if (coll === 'orders' && rec && rec.stockApplied) {
      const p = d.products.find((x) => x.id === rec.productId);
      if (p) p.stockQty = (Number(p.stockQty) || 0) + Number(rec.stockApplied);
    }
    if (coll === 'customers') ['invoices', 'deals', 'jobs'].forEach((c) => d[c].forEach((r) => { if (r.customerId === id) r.customerId = ''; }));
    if (coll === 'products') ['orders', 'enquiries', 'posts'].forEach((c) => d[c].forEach((r) => { if (r.productId === id) r.productId = ''; }));
    save();
  }

  function setSettings(patch) { Object.assign(get().settings, patch); save(); }
  function setSite(patch) { Object.assign(get().site, patch); save(); }
  function setAlertState(key, state) { const a = get().meta.alerts; if (state) a[key] = state; else delete a[key]; save(); }

  function resetSample() { const keepAuto = data && data.settings.autoLockMinutes; data = normalise(SEED.build()); if (keepAuto != null) data.settings.autoLockMinutes = keepAuto; save(); }
  function startEmpty() { const s = data.settings; data = normalise(SEED.empty()); data.settings.ownerName = s.ownerName; data.settings.autoLockMinutes = s.autoLockMinutes; save(); }
  function exportJSON() { return JSON.stringify(get(), null, 2); }
  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) throw new Error('This file is not a Business Command Centre backup.');
    data = normalise(parsed); save();
  }
  function sizeBytes() { try { return JSON.stringify(data).length; } catch (e) { return 0; } }

  G.STORE = {
    normalise, init, get, clear, save, upsert, remove, setSettings, setSite, setAlertState, resetSample, startEmpty, exportJSON, importJSON, sizeBytes,
    onChange: (fn) => listeners.push(fn), onSaveError: (fn) => { onSaveError = fn; }
  };
})();
