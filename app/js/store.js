/* Data storage in the browser (localStorage), with save hooks that keep records in step. Global: STORE */
(function () {
  const KEY = 'business-command-centre:v1';
  let data = null;
  let memoryOnly = false;
  const listeners = [];

  function storage() {
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
  }

  function normalise(d) {
    COLLECTIONS.forEach((k) => { if (!Array.isArray(d[k])) d[k] = []; });
    d.meta = d.meta || {}; d.meta.alerts = d.meta.alerts || {};
    const defaults = SEED.build().settings;
    const own = d.settings || {};
    d.settings = Object.assign({}, defaults, own);
    d.settings.weights = Object.assign({}, defaults.weights, own.weights || {});
    return d;
  }

  function load() {
    const ls = storage();
    let raw = null;
    try { raw = ls && ls.getItem(KEY); } catch (e) { memoryOnly = true; }
    if (raw) {
      try { data = normalise(JSON.parse(raw)); return data; } catch (e) { /* fall through to sample data */ }
    }
    data = SEED.build();
    save();
    return data;
  }

  function save() {
    const ls = storage();
    try { if (ls) ls.setItem(KEY, JSON.stringify(data)); else memoryOnly = true; } catch (e) { memoryOnly = true; }
    listeners.forEach((fn) => fn(data));
  }

  function get() { return data || load(); }

  /** Rules that run whenever a record is saved. */
  const HOOKS = {
    invoices(rec, before, d) {
      linkPayment(d, rec, 'invoiceId', 'Income', 'Sales', 'Payment ' + rec.number);
    },
    bills(rec, before, d) {
      linkPayment(d, rec, 'billId', 'Expense', rec.category || 'Other expense', rec.supplier);
    },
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
    }
  };

  // Paid invoices and bills create a matching bank transaction (and remove it if un-paid).
  function linkPayment(d, rec, linkKey, type, category, description) {
    const existing = d.transactions.find((t) => t[linkKey] === rec.id);
    if (rec.status === 'Paid') {
      if (!rec.paidDate) rec.paidDate = U.offset(0);
      const tx = existing || { id: U.uid(), [linkKey]: rec.id };
      Object.assign(tx, { date: rec.paidDate, type, category, description, amount: Number(rec.amount) || 0 });
      if (!existing) d.transactions.push(tx);
    } else {
      delete rec.paidDate;
      if (existing) d.transactions = d.transactions.filter((t) => t !== existing);
    }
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

  /** Insert or update. Returns a message from any hook (or undefined). */
  function upsert(coll, rec) {
    const d = get();
    rec = clean(coll, Object.assign({}, rec));
    const idx = rec.id ? d[coll].findIndex((x) => x.id === rec.id) : -1;
    const before = idx >= 0 ? Object.assign({}, d[coll][idx]) : null;
    if (!rec.id) rec.id = U.uid();
    const msg = HOOKS[coll] ? HOOKS[coll](rec, before, d) : undefined;
    if (idx >= 0) d[coll][idx] = rec; else d[coll].push(rec);
    save();
    return msg;
  }

  function remove(coll, id) {
    const d = get();
    d[coll] = d[coll].filter((x) => x.id !== id);
    if (coll === 'invoices') d.transactions = d.transactions.filter((t) => t.invoiceId !== id);
    if (coll === 'bills') d.transactions = d.transactions.filter((t) => t.billId !== id);
    if (coll === 'customers') {
      ['invoices', 'deals', 'jobs'].forEach((c) => d[c].forEach((r) => { if (r.customerId === id) r.customerId = ''; }));
    }
    save();
  }

  function setSettings(patch) { Object.assign(get().settings, patch); save(); }
  function setAlertState(key, state) { const a = get().meta.alerts; if (state) a[key] = state; else delete a[key]; save(); }

  function resetSample() { data = SEED.build(); save(); }
  function startEmpty() { data = SEED.empty(get().settings); save(); }
  function exportJSON() { return JSON.stringify(get(), null, 2); }
  function importJSON(text) {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || !parsed.settings) throw new Error('This file is not a Business Command Centre backup.');
    data = normalise(parsed); save();
  }

  (typeof window !== 'undefined' ? window : globalThis).STORE = {
    load, get, save, upsert, remove, setSettings, setAlertState, resetSample, startEmpty, exportJSON, importJSON,
    onChange: (fn) => listeners.push(fn), isMemoryOnly: () => memoryOnly
  };
})();
