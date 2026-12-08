/* Routing, navigation, forms and event handling. */
(function () {
  const $ = (sel, root) => (root || document).querySelector(sel);
  const e = U.esc;
  let current = { page: 'dashboard', sub: '', q: '' };

  /* ---------- Routing ---------- */
  function parseHash() {
    const h = decodeURIComponent((location.hash || '#/dashboard').slice(2));
    const [path, query] = h.split('?');
    const [page, sub] = path.split('/');
    const q = query && query.startsWith('q=') ? query.slice(2) : '';
    return { page: page || 'dashboard', sub: sub || '', q };
  }

  function render() {
    const d = STORE.get();
    current = parseHash();
    const mod = MODULES.find((x) => x.id === current.page);
    const view = VIEWS[current.page];
    if (!view) { location.hash = '#/dashboard'; return; }
    document.title = (mod ? mod.title : current.page === 'search' ? 'Search' : 'Alerts') + ' · ' + d.settings.businessName;
    $('#title').textContent = current.page === 'dashboard' ? greeting(d) : mod ? mod.title : current.page === 'search' ? 'Search' : 'Alerts';
    $('#eyebrow').textContent = d.settings.businessName + ' · ' + U.fmtLongToday();
    $('#sample-banner').hidden = !d.meta.sample;
    const u = VAULT.user(); $('#who').textContent = u ? u.name : '';
    renderNav(d);
    $('#view').innerHTML = view(d, current.page === 'search' ? current.q : current.sub);
    const s = $('#global-search'); if (current.page === 'search' && document.activeElement !== s) s.value = current.q;
  }

  function greeting(d) {
    const h = new Date().getHours();
    const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
    return part + (d.settings.ownerName ? ', ' + d.settings.ownerName : '');
  }

  function renderNav(d) {
    const alerts = M.alerts(d);
    const on = M.online(d);
    const badge = { dashboard: alerts.filter((a) => a.level === 'crit').length, tasks: M.tasks(d).overdue.length, compliance: M.compliance(d).overdue.length, orders: on.toFulfil.length, enquiries: M.enquiries(d).fresh.length, reviews: M.reviews(d).unanswered.length };
    let html = '', group = null;
    MODULES.forEach((mo) => {
      if (mo.group && mo.group !== group) { group = mo.group; html += '<p class="nav-group">' + e(group) + '</p>'; }
      const on = current.page === mo.id;
      html += '<a class="nav-link' + (on ? ' on' : '') + '" href="#/' + mo.id + '"' + (on ? ' aria-current="page"' : '') + '><span>' + e(mo.label) + '</span>' + (badge[mo.id] ? '<span class="badge" aria-label="' + badge[mo.id] + ' urgent">' + badge[mo.id] + '</span>' : '') + '</a>';
    });
    $('#nav').innerHTML = html;
  }

  /* ---------- Toast ---------- */
  let toastTimer;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ---------- Record form (modal) ---------- */
  const dlg = () => $('#modal');
  let editing = null;

  function openForm(coll, id, values) {
    const d = STORE.get(), S = SCHEMA[coll];
    const rec = values ? Object.assign({}, values) : id ? Object.assign({}, d[coll].find((x) => x.id === id)) : {};
    if (!id) S.fields.forEach((f) => { if (rec[f.key] == null && f.def != null) rec[f.key] = typeof f.def === 'function' ? f.def(d) : f.def; });
    editing = { coll, id, rec };
    const fields = S.fields.map((f) => fieldHtml(f, rec, d)).join('');
    dlg().innerHTML = '<form method="dialog" class="modal-form" id="record-form" novalidate>' +
      '<div class="modal-head"><h2>' + (id ? 'Edit ' : 'Add ') + e(S.singular) + '</h2><button type="button" class="icon-btn" data-act="close" aria-label="Close">✕</button></div>' +
      '<div class="modal-body form-grid">' + fields + '</div>' +
      '<p class="form-error" role="alert" hidden></p>' +
      '<div class="modal-foot">' + (id ? '<button type="button" class="btn danger-ghost" data-act="delete">Delete</button>' : '<span></span>') +
      '<div class="btn-row"><button type="button" class="btn ghost" data-act="close">Cancel</button><button type="submit" class="btn primary">Save</button></div></div></form>';
    updateShowIf();
    if (!dlg().open) { if (dlg().showModal) dlg().showModal(); else dlg().setAttribute('open', ''); }
    const first = dlg().querySelector('input,select,textarea'); if (first) first.focus();
  }

  function fieldHtml(f, rec, d) {
    const v = rec[f.key] == null ? '' : rec[f.key];
    const id = 'f_' + f.key, req = f.required ? ' required' : '';
    let input;
    if (f.type === 'select') input = '<select id="' + id + '" name="' + f.key + '"' + req + '>' + f.options.map((o) => '<option' + (String(o) === String(v) ? ' selected' : '') + '>' + e(o) + '</option>').join('') + '</select>';
    else if (f.type === 'ref') {
      const opts = (d[f.ref] || []).slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
      input = '<select id="' + id + '" name="' + f.key + '"' + req + '><option value="">' + (f.required ? 'Choose…' : '— None —') + '</option>' + opts.map((o) => '<option value="' + o.id + '"' + (o.id === v ? ' selected' : '') + '>' + e(o.name) + '</option>').join('') + '</select>' +
        (f.ref === 'customers' ? '<small><button type="button" class="link-btn" data-act="quick-customer">+ New customer</button></small>' : '');
    } else if (f.type === 'textarea') input = '<textarea id="' + id + '" name="' + f.key + '" rows="' + (f.rows || 3) + '">' + e(v) + '</textarea>';
    else if (f.type === 'image') {
      input = '<input type="hidden" id="' + id + '" name="' + f.key + '" value="' + e(v) + '"><div class="img-field"><div class="img-prev">' + (v ? '<img src="' + e(v) + '" alt="">' : '<span>No photo</span>') + '</div>' +
        '<div class="btn-row"><label class="btn ghost file-btn">' + (v ? 'Replace photo' : 'Upload photo') + '<input type="file" accept="image/*" data-act="image-pick" data-field="' + f.key + '"></label>' + (v ? '<button type="button" class="link-btn" data-act="image-remove" data-field="' + f.key + '">Remove</button>' : '') + '</div></div>';
    }
    else {
      const type = { money: 'number', number: 'number', date: 'date', email: 'email', url: 'url' }[f.type] || 'text';
      const extra = (f.type === 'money' ? ' step="0.01" min="0" inputmode="decimal"' : '') + (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '');
      input = (f.type === 'money' ? '<span class="money-in"><span>$</span>' : '') + '<input id="' + id + '" name="' + f.key + '" type="' + type + '" value="' + e(v) + '"' + req + extra + '>' + (f.type === 'money' ? '</span>' : '');
    }
    return '<div class="field' + (f.type === 'textarea' || f.type === 'image' ? ' wide' : '') + '" data-field="' + f.key + '"><label for="' + id + '">' + e(f.label) + (f.required ? ' <span class="req" aria-hidden="true">*</span>' : '') + '</label>' + input + (f.help ? '<small>' + e(f.help) + '</small>' : '') + '</div>';
  }

  function readForm() {
    const form = $('#record-form');
    const rec = Object.assign({}, editing.rec);
    SCHEMA[editing.coll].fields.forEach((f) => { const el = form.elements[f.key]; if (el) rec[f.key] = el.value.trim ? el.value.trim() : el.value; });
    return rec;
  }

  function updateShowIf() {
    if (!editing) return;
    const rec = readFormSafe();
    SCHEMA[editing.coll].fields.forEach((f) => {
      if (!f.showIf) return;
      const w = dlg().querySelector('[data-field="' + f.key + '"]');
      if (w) w.hidden = !f.showIf(rec);
    });
  }
  function readFormSafe() { try { return readForm(); } catch (err) { return editing.rec; } }

  function saveForm() {
    const rec = readForm(), S = SCHEMA[editing.coll];
    const missing = S.fields.filter((f) => f.required && (rec[f.key] === '' || rec[f.key] == null) && !(f.showIf && !f.showIf(rec)));
    const err = dlg().querySelector('.form-error');
    if (missing.length) { err.textContent = 'Please fill in: ' + missing.map((f) => f.label).join(', ') + '.'; err.hidden = false; const el = $('#record-form').elements[missing[0].key]; if (el) el.focus(); return; }
    // Status-dependent dates (paid on, completed on…) are cleared when hidden; other hidden fields are kept
    S.fields.forEach((f) => { if (f.showIf && !f.showIf(rec) && f.type === 'date') delete rec[f.key]; });
    const isNew = !editing.id;
    if (!rec.id) rec.id = U.uid();
    if (editing.parent && editing.coll === 'customers') editing.parent.values.customerId = rec.id;
    const msg = STORE.upsert(editing.coll, rec);
    closeForm();
    toast(msg || (isNew ? S.singular.charAt(0).toUpperCase() + S.singular.slice(1) + ' added.' : 'Saved.'));
  }

  function closeForm() {
    const parent = editing && editing.parent;
    if (dlg().open) { if (dlg().close) dlg().close(); else dlg().removeAttribute('open'); }
    editing = null;
    // Back to the half-filled form after adding a customer from inside it
    if (parent) openForm(parent.coll, parent.id, parent.values);
  }

  /* ---------- Events ---------- */
  document.addEventListener('click', (ev) => {
    const t = ev.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act, coll = t.dataset.coll, id = t.dataset.id;
    const d = STORE.get();
    switch (act) {
      case 'add': openForm(coll); break;
      case 'edit': openForm(coll, id); break;
      case 'close': ev.preventDefault(); closeForm(); break;
      case 'delete':
        if (t.dataset.confirm) { STORE.remove(editing.coll, editing.id); const s = SCHEMA[editing.coll].singular; editing.parent = null; closeForm(); toast('Deleted ' + s + '.'); }
        else { t.dataset.confirm = '1'; t.textContent = 'Click again to delete'; }
        break;
      case 'quick-customer': {
        const parent = { coll: editing.coll, id: editing.id, values: readForm() };
        editing = null;
        openForm('customers');
        editing.parent = parent;
        break;
      }
      case 'filter': UI.table[coll].filter = t.dataset.val; UI.table[coll].showAll = false; render(); break;
      case 'sort': { const st = UI.table[coll]; const i = Number(t.dataset.val); if (st.sort === i) st.dir = -st.dir; else { st.sort = i; st.dir = 1; } render(); break; }
      case 'showall': UI.table[coll].showAll = true; render(); break;
      case 'alert-task': {
        const a = M.alerts(d).find((x) => x.key === t.dataset.key);
        if (a) {
          const area = { finance: 'Finance', customers: 'Customers', sales: 'Sales', inventory: 'Inventory', operations: 'Operations', assets: 'Assets', people: 'People', compliance: 'Compliance', risks: 'Risk', projects: 'Projects', tasks: 'General' }[a.route] || 'General';
          STORE.upsert('tasks', { title: a.task, area, owner: d.settings.ownerName || '', dueDate: U.offset(a.level === 'crit' ? 1 : 7), priority: a.level === 'crit' ? 'High' : 'Medium', status: 'Open', notes: a.body });
          STORE.setAlertState(a.key, 'tasked'); toast('Task created.');
        }
        break;
      }
      case 'alert-dismiss': STORE.setAlertState(t.dataset.key, 'dismissed'); toast('Alert dismissed.'); break;
      case 'alerts-restore': Object.keys(d.meta.alerts).forEach((k) => { if (d.meta.alerts[k] === 'dismissed') delete d.meta.alerts[k]; }); STORE.save(); break;
      case 'deal-move': {
        const deal = Object.assign({}, d.deals.find((x) => x.id === id));
        const order = ['Lead', 'Qualified', 'Quoted', 'Negotiation', 'Won'];
        deal.stage = t.dataset.val === 'next' ? order[order.indexOf(deal.stage) + 1] : t.dataset.val;
        if (deal.stage === 'Won' || deal.stage === 'Lost') deal.expectedClose = U.offset(0);
        STORE.upsert('deals', deal); toast(deal.name + ' moved to ' + deal.stage + '.');
        break;
      }
      case 'lock': AUTH.lock(); break;
      case 'order-fulfil': {
        const o = Object.assign({}, d.orders.find((x) => x.id === id), { status: 'Fulfilled' });
        toast(STORE.upsert('orders', o) || o.number + ' marked fulfilled.'); break;
      }
      case 'enquiry-deal': {
        const q = d.enquiries.find((x) => x.id === id);
        const dealId = U.uid();
        const custMatch = d.customers.find((c) => c.name.toLowerCase() === String(q.name).toLowerCase());
        STORE.upsert('deals', { id: dealId, name: (refName(d, 'products', q.productId) || q.type) + ' – ' + q.name, customerId: custMatch ? custMatch.id : '', stage: q.status === 'Quoted' ? 'Quoted' : 'Qualified', value: Number(q.value) || 0, expectedClose: q.preferredDate || U.offset(30), source: 'Website', owner: d.settings.ownerName || '' });
        STORE.upsert('enquiries', Object.assign({}, q, { dealId, status: q.status === 'New' ? 'Contacted' : q.status }));
        toast('Added to the sales pipeline.'); break;
      }
      case 'post-done': {
        const p = Object.assign({}, d.posts.find((x) => x.id === id), { status: 'Posted' });
        STORE.upsert('posts', p); toast('Marked as posted. Add reach and clicks later via Edit.'); break;
      }
      case 'image-remove': { const h = $('#record-form').elements[t.dataset.field]; h.value = ''; editing.rec = readForm(); openForm(editing.coll, editing.id, editing.rec); break; }
      case 'sf-download': download('index.html', STOREFRONT.build(d), 'text/html'); toast('Store page downloaded. Upload it to the store folder on GitHub.'); break;
      case 'sf-copy': {
        const html = STOREFRONT.build(d);
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(html).then(() => toast('Page code copied (' + Math.round(html.length / 1024) + ' KB).'), () => toast('Copy was blocked by the browser. Use Download instead.'));
        else toast('Copy is not available here. Use Download instead.');
        break;
      }
      case 'sf-open': {
        const url = URL.createObjectURL(new Blob([STOREFRONT.build(d)], { type: 'text/html' }));
        const w = window.open(url, '_blank', 'noopener'); if (!w) toast('Your browser blocked the new tab. Use the preview below or Download.');
        setTimeout(() => URL.revokeObjectURL(url), 60000); break;
      }
      case 'stripe-cancel': UI.importPreview = null; render(); break;
      case 'stripe-import': {
        const ip = UI.importPreview; if (!ip) break;
        ip.rows.forEach((r) => STORE.upsert('orders', r));
        UI.importPreview = null; UI.table.orders = Object.assign(UI.table.orders || {}, { filter: 'all' });
        toast(ip.rows.length + ' orders imported.'); break;
      }
      case 'whatif-reset': UI.whatIf = { extra: 0, collect: false }; render(); break;
      case 'ask': ask(t.dataset.val); break;
      case 'export': download('business-command-centre-backup-' + U.offset(0) + '.json', STORE.exportJSON(), 'application/json'); toast('Backup downloaded.'); break;
      case 'export-csv': exportCSV(); break;
      case 'reset-sample':
        if (t.dataset.confirm) { STORE.resetSample(); UI.chat = []; toast('Sample data restored.'); }
        else { t.dataset.confirm = '1'; t.textContent = 'Click again: this replaces all data'; }
        break;
      case 'start-empty':
        if (t.dataset.confirm) { STORE.startEmpty(); UI.chat = []; toast('All clear. Start by adding your settings and customers.'); location.hash = '#/settings'; }
        else { t.dataset.confirm = '1'; t.textContent = 'Click again: this deletes all data'; }
        break;
    }
  });

  document.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.closest('#record-form') && t.dataset.act !== 'image-pick') { updateShowIf(); return; }
    const act = t.dataset.act;
    if (act === 'toggle-done') {
      const d = STORE.get(); const coll = t.dataset.coll;
      const rec = Object.assign({}, d[coll].find((x) => x.id === t.dataset.id));
      rec.status = t.checked ? 'Done' : 'Open';
      const msg = STORE.upsert(coll, rec);
      toast(msg || (t.checked ? 'Marked done.' : 'Reopened.'));
    } else if (act === 'whatif-collect') { UI.whatIf.collect = t.checked; render(); }
    else if (act === 'whatif-extra') { UI.whatIf.extra = Math.max(0, Number(t.value) || 0); render(); }
    else if (act === 'image-pick' && t.files && t.files[0]) {
      resizeImage(t.files[0], 900).then((url) => {
        const h = $('#record-form').elements[t.dataset.field]; h.value = url;
        editing.rec = readForm(); openForm(editing.coll, editing.id, editing.rec);
      }).catch((err) => toast(err.message));
    }
    else if (act === 'stripe-csv' && t.files && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => { try { UI.importPreview = IMPORTER.stripe(STORE.get(), reader.result); render(); } catch (err) { toast('Import failed: ' + err.message); } };
      reader.readAsText(t.files[0]);
    }
    else if (act === 'import' && t.files && t.files[0]) {
      const reader = new FileReader();
      reader.onload = () => { try { STORE.importJSON(reader.result); UI.chat = []; toast('Backup imported.'); } catch (err) { toast('Import failed: ' + err.message); } };
      reader.readAsText(t.files[0]);
    }
  });

  let searchTimer;
  document.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.dataset.act === 'tsearch') {
      UI.table[t.dataset.coll].q = t.value;
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => { const pos = t.selectionStart; render(); const again = document.querySelector('[data-act="tsearch"][data-coll="' + t.dataset.coll + '"]'); if (again) { again.focus(); again.setSelectionRange(pos, pos); } }, 200);
    }
  });

  document.addEventListener('submit', (ev) => {
    const f = ev.target;
    if (f.id === 'record-form') { ev.preventDefault(); saveForm(); }
    else if (f.dataset.act === 'ask-form') { ev.preventDefault(); const i = f.querySelector('input'); ask(i.value); }
    else if (f.dataset.act === 'settings-form') {
      ev.preventDefault();
      const d = STORE.get(), patch = {}, weights = Object.assign({}, d.settings.weights);
      Array.from(f.elements).forEach((el) => {
        if (!el.name) return;
        if (el.name.startsWith('w_')) weights[el.name.slice(2)] = Number(el.value) || 0;
        else patch[el.name] = el.type === 'number' ? Number(el.value) || 0 : el.value.trim();
      });
      patch.weights = weights;
      STORE.setSettings(patch); toast('Settings saved.');
    } else if (f.dataset.act === 'site-form') {
      ev.preventDefault();
      const patch = {}; Array.from(f.elements).forEach((el) => { if (el.name) patch[el.name] = el.value.trim(); });
      STORE.setSite(patch); toast('Website settings saved.');
    } else if (f.dataset.act === 'autolock-form') {
      ev.preventDefault(); STORE.setSettings({ autoLockMinutes: Number(f.elements.autoLockMinutes.value) }); toast('Saved.');
    } else if (f.dataset.act === 'password-form') {
      ev.preventDefault();
      const E = f.elements;
      if (E.next.value.length < 10) { toast('Use a new password of at least 10 characters.'); return; }
      if (E.next.value !== E.confirm.value) { toast('The new passwords do not match.'); return; }
      VAULT.changePassword(E.current.value, E.next.value, STORE.get()).then(() => { f.reset(); toast('Password changed.'); }).catch((err) => toast(err.message));
    } else if (f.id === 'search-form') {
      ev.preventDefault(); const q = $('#global-search').value.trim();
      if (q) location.hash = '#/search?q=' + encodeURIComponent(q);
    }
  });

  // Escape closes the form the same way Cancel does
  dlg().addEventListener('cancel', (ev) => { ev.preventDefault(); closeForm(); });
  document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && editing && !dlg().showModal) closeForm(); });

  function ask(q) {
    q = String(q || '').trim(); if (!q) return;
    UI.chat.push({ who: 'me', text: q }, { who: 'ai', text: ASSIST.answer(STORE.get(), q) });
    render();
    const i = $('#ask-input'); if (i) i.focus();
    const c = document.querySelector('.chat'); if (c) c.lastElementChild.scrollIntoView({ block: 'nearest' });
  }

  function resizeImage(file, max) {
    return new Promise((resolve, reject) => {
      if (!/^image\//.test(file.type)) return reject(new Error('Please choose an image file.'));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const scale = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
        const ctx = c.getContext('2d'); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); resolve(c.toDataURL('image/jpeg', 0.82));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('That image could not be read.')); };
      img.src = url;
    });
  }

  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  function exportCSV() {
    const d = STORE.get();
    const q = (v) => { const s = String(v == null ? '' : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
    let out = '';
    COLLECTIONS.forEach((coll) => {
      const F = SCHEMA[coll].fields;
      out += SCHEMA[coll].label + '\n' + F.map((f) => q(f.label)).join(',') + '\n';
      d[coll].forEach((r) => { out += F.map((f) => q(f.type === 'ref' ? refName(d, f.ref, r[f.key]) : r[f.key])).join(',') + '\n'; });
      out += '\n';
    });
    download('business-command-centre-' + U.offset(0) + '.csv', out, 'text/csv');
    toast('CSV downloaded.');
  }

  /* ---------- Start ---------- */
  let started = false;
  function startApp() {
    if (started) return; started = true;
    STORE.onChange(() => { if (VAULT.isUnlocked()) render(); });
    STORE.onSaveError((err) => toast('Could not save: ' + err.message + ' Export a backup now.'));
    window.addEventListener('hashchange', () => { if (!VAULT.isUnlocked()) return; render(); window.scrollTo(0, 0); const m = $('#main'); if (m) m.focus({ preventScroll: true }); });
    $('#menu-toggle').addEventListener('click', () => { const n = $('#sidebar'); const open = n.classList.toggle('open'); $('#menu-toggle').setAttribute('aria-expanded', open); });
    $('#nav').addEventListener('click', (ev) => { if (ev.target.closest('a')) { $('#sidebar').classList.remove('open'); $('#menu-toggle').setAttribute('aria-expanded', 'false'); } });
  }
  AUTH.boot({
    onUnlock(data, isNew) {
      startApp();
      STORE.init(data);
      if (isNew) location.hash = '#/dashboard';
      render();
      if (isNew) toast('Your login is set up. Your data is now encrypted on this device.');
    },
    onLock() {
      if (dlg().open) closeForm();
      STORE.clear(); UI.chat = []; UI.importPreview = null;
      $('#view').innerHTML = ''; $('#nav').innerHTML = '';
    }
  });
})();
