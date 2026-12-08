/* Page renderers. Each returns an HTML string; app.js wires up the events. Global: VIEWS, UI */
(function () {
  const e = U.esc, m = U.money, mc = (v) => U.money(v, { compact: true });

  /* Screen state that is not business data (filters, what-ifs, chat). */
  const UI = {
    table: {},
    whatIf: { extra: 0, collect: false },
    chat: [],
    importPreview: null
  };

  /* ---------- Building blocks ---------- */
  const tile = (label, value, sub, cls) => '<div class="card tile"><p class="lbl">' + e(label) + '</p><p class="big' + (cls ? ' ' + cls : '') + '">' + value + '</p>' + (sub ? '<p class="sub">' + sub + '</p>' : '') + '</div>';
  const tiles = (arr) => '<div class="grid g200">' + arr.join('') + '</div>';
  const card = (title, body, extra) => '<section class="card">' + (title ? '<div class="row-head"><h2>' + e(title) + '</h2>' + (extra || '') + '</div>' : '') + body + '</section>';
  const link = (route, text) => '<a href="#/' + route + '">' + e(text) + '</a>';
  const empty = (text) => '<p class="empty">' + e(text) + '</p>';

  const QUICK = {
    invoices: [['open', 'Unpaid', (r) => r.status === 'Sent'], ['overdue', 'Overdue', (r) => r.status === 'Sent' && U.until(r.dueDate) < 0], ['Paid', 'Paid', (r) => r.status === 'Paid'], ['Draft', 'Drafts', (r) => r.status === 'Draft'], ['all', 'All', () => true]],
    bills: [['open', 'Unpaid', (r) => r.status !== 'Paid'], ['Paid', 'Paid', (r) => r.status === 'Paid'], ['all', 'All', () => true]],
    deals: [['open', 'Open', (r) => !['Won', 'Lost'].includes(r.stage)], ['Won', 'Won', (r) => r.stage === 'Won'], ['Lost', 'Lost', (r) => r.stage === 'Lost'], ['all', 'All', () => true]],
    jobs: [['open', 'Not done', (r) => r.status !== 'Done'], ['Done', 'Done', (r) => r.status === 'Done'], ['all', 'All', () => true]],
    tasks: [['open', 'Open', (r) => r.status !== 'Done'], ['Done', 'Done', (r) => r.status === 'Done'], ['all', 'All', () => true]],
    compliance: [['open', 'Open', (r) => r.status !== 'Done'], ['Done', 'Done', (r) => r.status === 'Done'], ['all', 'All', () => true]],
    staff: [['open', 'Current', (r) => r.status !== 'Left'], ['Left', 'Former', (r) => r.status === 'Left'], ['all', 'All', () => true]],
    inventory: [['all', 'All', () => true], ['low', 'To reorder', (r) => (Number(r.qty) || 0) <= (Number(r.reorderPoint) || 0)]],
    projects: [['open', 'Active', (r) => r.status !== 'Done'], ['Done', 'Done', (r) => r.status === 'Done'], ['all', 'All', () => true]],
    orders: [['all', 'All', () => true], ['fulfil', 'To fulfil', (r) => r.status === 'Paid'], ['New', 'Awaiting payment', (r) => r.status === 'New'], ['Fulfilled', 'Fulfilled', (r) => r.status === 'Fulfilled'], ['Refunded', 'Refunded', (r) => r.status === 'Refunded' || r.status === 'Cancelled']],
    enquiries: [['open', 'Open', (r) => !['Won', 'Booked', 'Lost'].includes(r.status)], ['New', 'New', (r) => r.status === 'New'], ['closed', 'Closed', (r) => ['Won', 'Booked', 'Lost'].includes(r.status)], ['all', 'All', () => true]],
    products: [['all', 'All', () => true], ['online', 'On the store', (r) => r.online === 'Yes'], ['offline', 'Not online', (r) => r.online !== 'Yes'], ['fix', 'Needs attention', (r) => r.online === 'Yes' && STATUS.product(r).cls !== 'good']],
    posts: [['upcoming', 'Planned', (r) => r.status !== 'Posted'], ['Posted', 'Posted', (r) => r.status === 'Posted'], ['all', 'All', () => true]],
    reviews: [['all', 'All', () => true], ['reply', 'Needs reply', (r) => !String(r.response || '').trim()], ['site', 'On the store', (r) => r.showOnSite === 'Yes']],
    discounts: [['all', 'All', () => true]],
    goals: [['open', 'Active', (r) => r.status !== 'Done'], ['Done', 'Done', (r) => r.status === 'Done'], ['all', 'All', () => true]]
  };

  function colSpec(coll, c) {
    const S = SCHEMA[coll];
    if (typeof c === 'string') c = { key: c };
    if (c.key && !c.label) { const f = S.fields.find((x) => x.key === c.key); c = Object.assign({ label: f ? f.label.replace(/ \(.*\)$/, '') : c.key, field: f }, c); }
    else if (c.key) c = Object.assign({ field: S.fields.find((x) => x.key === c.key) }, c);
    return c;
  }
  function cellValue(c, r, d) {
    if (c.text) return c.text(r, d);
    return r[c.key];
  }
  function cellHtml(c, r, d) {
    if (c.html) return c.html(r, d);
    const v = cellValue(c, r, d);
    if (c.fmt === 'money') return m(v);
    const t = c.field && c.field.type;
    if (t === 'date') return U.fmtDate(v);
    if (t === 'money') return m(v);
    if (t === 'number') return v === '' || v == null ? '' : U.num(v);
    if (t === 'ref') return e(refName(d, c.field.ref, v));
    return e(v);
  }

  /** A searchable, sortable, filterable table of one record type with add / edit. */
  function table(coll, d, opts) {
    const o = opts || {};
    const S = SCHEMA[coll];
    const st = UI.table[coll] || (UI.table[coll] = { q: '', filter: QUICK[coll] ? QUICK[coll][0][0] : 'all', sort: null, dir: 1 });
    const cols = S.columns.map((c) => colSpec(coll, c));
    let rows = (d[coll] || []).slice();
    const qf = (QUICK[coll] || []).find((x) => x[0] === st.filter);
    if (qf) rows = rows.filter(qf[2]);
    if (o.filter) rows = rows.filter(o.filter);
    if (st.q) {
      const q = st.q.toLowerCase();
      rows = rows.filter((r) => cols.map((c) => String(cellValue(c, r, d) == null ? '' : cellValue(c, r, d))).join(' ').toLowerCase().includes(q) || Object.values(r).join(' ').toLowerCase().includes(q));
    }
    if (st.sort != null && cols[st.sort]) {
      const c = cols[st.sort];
      rows.sort((a, b) => {
        const va = cellValue(c, a, d), vb = cellValue(c, b, d);
        const na = Number(va), nb = Number(vb);
        const cmp = Number.isFinite(na) && Number.isFinite(nb) && va !== '' && vb !== '' ? na - nb : String(va == null ? '' : va).localeCompare(String(vb == null ? '' : vb));
        return cmp * st.dir;
      });
    } else if (S.sort) rows.sort(S.sort);

    const chips = (QUICK[coll] || []).map(([k, label, fn]) => '<button type="button" class="chip' + (st.filter === k ? ' on' : '') + '" data-act="filter" data-coll="' + coll + '" data-val="' + k + '">' + e(label) + ' <span class="count">' + (d[coll] || []).filter(fn).length + '</span></button>').join('');
    const head = '<div class="table-tools">' +
      '<div class="chips">' + chips + '</div>' +
      '<div class="tools-right"><label class="mini-search"><span class="sr-only">Search ' + e(S.label.toLowerCase()) + '</span><input type="search" data-act="tsearch" data-coll="' + coll + '" value="' + e(st.q) + '" placeholder="Search ' + e(S.label.toLowerCase()) + '"></label>' +
      '<button type="button" class="btn primary" data-act="add" data-coll="' + coll + '">Add ' + e(S.singular) + '</button></div></div>';

    if (!rows.length) return (o.noHead ? '' : head) + empty((d[coll] || []).length ? 'Nothing matches this filter.' : 'No ' + S.label.toLowerCase() + ' yet. Use "Add ' + S.singular + '" to create the first one.');

    const limit = st.showAll ? rows.length : (o.limit || 50);
    let html = head + '<div class="scroll"><table><thead><tr>' + cols.map((c, i) => c.check ? '<th class="check-col"><span class="sr-only">Done</span></th>' :
      '<th' + (c.num ? ' class="num"' : '') + '><button type="button" class="th-sort" data-act="sort" data-coll="' + coll + '" data-val="' + i + '">' + e(c.label) + (st.sort === i ? (st.dir > 0 ? ' ▲' : ' ▼') : '') + '</button></th>').join('') + '<th><span class="sr-only">Actions</span></th></tr></thead><tbody>';
    rows.slice(0, limit).forEach((r) => {
      html += '<tr>' + cols.map((c) => c.check
        ? '<td class="check-col"><input type="checkbox" aria-label="Mark done: ' + e(SCHEMA.title(coll, r)) + '" data-act="toggle-done" data-coll="' + coll + '" data-id="' + r.id + '"' + (r.status === 'Done' ? ' checked' : '') + '></td>'
        : '<td' + (c.num ? ' class="num"' : '') + '>' + cellHtml(c, r, d) + '</td>').join('') +
        '<td class="row-act">' + (S.rowActions || []).filter((a) => a.show(r)).map((a) => '<button type="button" class="link-btn" data-act="' + a.act + '" data-coll="' + coll + '" data-id="' + r.id + '">' + e(a.label) + '</button>').join('') + '<button type="button" class="link-btn" data-act="edit" data-coll="' + coll + '" data-id="' + r.id + '">Edit</button></td></tr>';
    });
    html += '</tbody></table></div>';
    if (rows.length > limit) html += '<p class="sub small">Showing ' + limit + ' of ' + rows.length + '. <button type="button" class="link-btn" data-act="showall" data-coll="' + coll + '">Show all</button></p>';
    return html;
  }

  function tabs(module, current, list) {
    return '<div class="tabs" role="tablist">' + list.map(([k, label]) => '<a role="tab" href="#/' + module + (k ? '/' + k : '') + '" class="tab' + (current === k ? ' on' : '') + '" aria-selected="' + (current === k) + '">' + e(label) + '</a>').join('') + '</div>';
  }

  /* ---------- Dashboard ---------- */
  function dashboard(d) {
    const h = M.health(d), fc = M.forecast(d), cur = M.monthPL(d, 0), q = M.quarterPL(d), ar = M.receivables(d), pipe = M.pipeline(d);
    const target = Number(d.settings.monthlyRevenueTarget) || 0;
    const alerts = M.alerts(d), up = M.upcoming(d, 60), tk = M.tasks(d);
    const weakest = h.areas.slice().sort((a, b) => a.score - b.score).slice(0, 2).map((a) => a.label.toLowerCase());
    const thin = !d.invoices.length && !d.transactions.length && !d.orders.length;
    const verdict = thin ? 'Add your data to get a real score' : h.score >= 75 ? 'Healthy' : h.score >= 60 ? 'Fair' : 'Needs attention';

    const areas = h.areas.map((a) => '<a class="area-row" href="#/' + a.route + '"><span>' + e(a.label) + '</span><div class="track"><div style="width:' + a.score + '%;background:' + (a.score >= 75 ? '#0F766E' : a.score >= 60 ? '#D97706' : '#B91C1C') + '"></div></div><b>' + a.score + '</b><small>' + e(a.note) + '</small></a>').join('');

    const alertList = alerts.length ? alerts.slice(0, 8).map((a) => alertRow(a)).join('') + (alerts.length > 8 ? '<p class="sub small">' + (alerts.length - 8) + ' more. <a href="#/alerts">See all alerts</a></p>' : '') : empty('Nothing needs attention right now.');

    const upList = up.length ? '<div class="scroll"><table><thead><tr><th>Date</th><th>What</th><th>Area</th></tr></thead><tbody>' + up.slice(0, 10).map((u) => '<tr><td class="nowrap">' + U.fmtDate(u.date) + '</td><td><a href="#/' + u.route + '">' + e(u.what) + '</a></td><td>' + e(u.area) + '</td></tr>').join('') + '</tbody></table></div>' : empty('Nothing due in the next 60 days.');

    const taskList = tk.overdue.concat(tk.dueSoon).slice(0, 6);
    const taskHtml = taskList.length ? '<ul class="task-list">' + taskList.map((t) => '<li><input type="checkbox" aria-label="Mark done: ' + e(t.title) + '" data-act="toggle-done" data-coll="tasks" data-id="' + t.id + '"><span>' + e(t.title) + '</span>' + pill(STATUS.task(t).cls, STATUS.task(t).text) + '</li>').join('') + '</ul>' : empty('No tasks due this week.');

    return '<div class="stack">' +
      '<div class="grid g340">' +
        '<section class="card health"><div class="health-top">' + CH.ring(h.score, 136) + '<div><p class="lbl">Business Health Score</p><p class="verdict">' + verdict + '</p><p class="sub">Weakest areas: ' + e(weakest.join(' and ')) + '. Select an area to open it.</p></div></div><div class="areas">' + areas + '</div></section>' +
        '<section class="card"><p class="lbl">Cash in bank</p><p class="big">' + m(M.cash(d)) + '</p><p class="sub">13-week low ' + m(fc.min) + ' in week ' + fc.minWeek + ' · buffer ' + mc(d.settings.cashBuffer) + '</p>' +
          CH.line(fc.points, { compact: true, threshold: Number(d.settings.cashBuffer) || 0, height: 150, cssHeight: 120, markMin: true, label: '13-week cash forecast' }) +
          '<p class="sub small">' + link('finance', 'Open the forecast and what-if scenarios') + '</p></section>' +
      '</div>' +
      tiles([
        tile('Revenue this month', mc(cur.revenue), target ? U.pct(cur.revenue / target * 100) + ' of ' + mc(target) + ' target · ' + U.pct(M.monthPace() * 100) + ' of month gone' : ''),
        tile('Gross margin, 90 days', U.pct(q.gm, 1), 'Target ' + d.settings.grossMarginTarget + '% · net ' + U.pct(q.nm, 1)),
        tile('Owed to you', mc(ar.total), '<span class="' + (ar.overdue ? 't-warn' : '') + '">' + mc(ar.overdue) + ' overdue</span> · ' + ar.debtorDays + ' debtor days'),
        tile('Sales pipeline', mc(pipe.total), pipe.open.length + ' open deals · ' + U.pct(pipe.winRate) + ' win rate'),
        (() => { const on = M.online(d); return tile('Online sales, 30 days', mc(on.rev30), on.orders30 + ' orders' + (on.toFulfil.length ? ' · <a href="#/orders">' + on.toFulfil.length + ' to fulfil</a>' : '')); })()
      ]) +
      '<div class="grid g340">' +
        card('Needs attention', alertList, '<span class="pill ' + (alerts.some((a) => a.level === 'crit') ? 'crit' : alerts.length ? 'warn' : 'good') + '">' + alerts.length + ' alert' + (alerts.length === 1 ? '' : 's') + '</span>') +
        '<div class="stack">' + card('Coming up in the next 60 days', upList) + card('Tasks due this week', taskHtml, link('tasks', 'All tasks')) + '</div>' +
      '</div></div>';
  }

  function alertRow(a) {
    const label = { crit: 'Urgent', warn: 'Watch', info: 'Heads up' }[a.level];
    return '<div class="alert"><span class="pill ' + a.level + '">' + label + '</span><div class="alert-main"><div class="alert-title">' + e(a.title) + '</div><div class="alert-body">' + e(a.body) + '</div>' +
      '<div class="alert-acts"><a href="#/' + a.route + '" class="link-btn">Open</a>' +
      (a.tasked ? '<span class="t-good small">Task created</span>' : '<button type="button" class="link-btn" data-act="alert-task" data-key="' + e(a.key) + '">Create task</button>') +
      '<button type="button" class="link-btn quiet" data-act="alert-dismiss" data-key="' + e(a.key) + '">Dismiss</button></div></div></div>';
  }

  function alertsPage(d) {
    const al = M.alerts(d);
    const dismissed = Object.keys(d.meta.alerts).filter((k) => d.meta.alerts[k] === 'dismissed').length;
    return card('All alerts', al.length ? al.map(alertRow).join('') : empty('Nothing needs attention right now.'),
      dismissed ? '<button type="button" class="btn ghost" data-act="alerts-restore">Show ' + dismissed + ' dismissed</button>' : '');
  }

  /* ---------- Finance ---------- */
  function finance(d, sub) {
    const s = d.settings, fc = M.forecast(d, { extraWeekly: UI.whatIf.extra, extraFrom: 2, collectOverdue: UI.whatIf.collect }), base = M.forecast(d);
    const cur = M.monthPL(d, 0), prev = M.monthPL(d, -1), q = M.quarterPL(d), ar = M.receivables(d), ap = M.payables(d, 14);
    const target = Number(s.monthlyRevenueTarget) || 0;
    const weeks = ['Now'].concat(Array.from({ length: 13 }, (_, i) => (i % 2 === 0 ? 'Wk ' + (i + 1) : '')));
    const changed = UI.whatIf.extra || UI.whatIf.collect;
    const plRow = (label, k, bold, pct) => '<tr' + (bold ? ' class="b"' : '') + '><td>' + label + '</td>' + [cur, prev, q].map((p) => '<td class="num">' + (pct ? U.pct(p[k], 1) : m(p[k])) + '</td>').join('') + '</tr>';

    const overview = '<div class="stack">' +
      tiles([
        tile('Cash in bank', m(M.cash(d)), U.num(Math.round(M.runwayWeeks(d) * 10) / 10) + ' weeks of costs'),
        tile('13-week low', mc(base.min), 'Week ' + base.minWeek + ' · buffer ' + mc(s.cashBuffer), base.min < s.cashBuffer ? 't-crit' : ''),
        tile('Revenue this month', mc(cur.revenue), target ? U.pct(cur.revenue / target * 100) + ' of ' + mc(target) + ' target' : ''),
        tile('Owed to you', mc(ar.total), mc(ar.overdue) + ' overdue · ' + ar.debtorDays + ' debtor days'),
        tile('Bills due in 14 days', mc(ap.soonTotal), ap.soon.length + ' bills · ' + mc(ap.total) + ' unpaid in total')
      ]) +
      card('13-week cash forecast',
        '<div class="whatif"><label>Extra weekly cost from week 3 (e.g. a new hire) <span class="money-in"><span>$</span><input type="number" min="0" step="100" data-act="whatif-extra" value="' + (UI.whatIf.extra || '') + '" placeholder="0"></span></label>' +
        '<label class="check"><input type="checkbox" data-act="whatif-collect"' + (UI.whatIf.collect ? ' checked' : '') + '> Collect all overdue invoices this week</label>' +
        (changed ? '<button type="button" class="link-btn" data-act="whatif-reset">Reset scenario</button>' : '') + '</div>' +
        CH.line(fc.points, { threshold: Number(s.cashBuffer) || 0, xLabels: weeks, markMin: true, label: '13-week cash forecast' }) +
        '<p class="note">' + (changed ? '<b>Scenario:</b> low point ' + m(fc.min) + ' in week ' + fc.minWeek + ' (base case ' + m(base.min) + '), ending at ' + m(fc.end) + '. ' : 'Low point ' + m(fc.min) + ' in week ' + fc.minWeek + ', ending at ' + m(fc.end) + '. ') +
        'Built from open invoices and bills by due date, overdue invoices assumed paid two weeks late, weekly fixed costs of ' + mc(s.weeklyFixedCosts) + ', and from week 5 expected receipts of ' + mc(s.expectedWeeklyReceipts) + ' and supplier costs of ' + mc(s.expectedWeeklySupplierCosts) + ' a week. ' + link('settings', 'Change assumptions') + '</p>') +
      '<div class="grid g340">' +
        card('Profit and loss', '<div class="scroll"><table><thead><tr><th></th><th class="num">This month</th><th class="num">Last month</th><th class="num">Last 90 days</th></tr></thead><tbody>' +
          plRow('Revenue', 'revenue') + plRow('Cost of sales', 'cos') + plRow('Gross profit', 'gross', true) + plRow('Gross margin', 'gm', false, true) + plRow('Overheads', 'overheads') + plRow('Net profit', 'net', true) + plRow('Net margin', 'nm', false, true) +
          '</tbody></table></div><p class="sub small">From invoices and bills by date plus other bank items. Amounts include GST; tax payments are left out.</p>') +
        card('Revenue by month', CH.bars(M.revenueByMonth(d, 6), { target, label: 'Revenue by month' })) +
      '</div>' +
      card('Who owes you: debtors ageing', CH.hbars(ar.buckets.map(([label, v], i) => ({ label, value: v, display: m(v), warn: i >= 2 })), {}) + '<p class="sub small">' + link('finance/invoices', 'See unpaid invoices') + '</p>') +
      '</div>';

    const tabList = [['', 'Overview'], ['invoices', 'Invoices'], ['bills', 'Bills'], ['transactions', 'Bank transactions']];
    let body = overview;
    if (sub === 'invoices') body = card('', table('invoices', d)) + '<p class="sub small">Mark an invoice Paid and a matching bank transaction is added automatically.</p>';
    if (sub === 'bills') body = card('', table('bills', d)) + '<p class="sub small">Mark a bill Paid and a matching bank transaction is added automatically.</p>';
    if (sub === 'transactions') body = card('', table('transactions', d)) + '<p class="sub small">Opening balance ' + m(s.openingBalance) + ' (set in Settings) plus these transactions gives today\'s bank balance of ' + m(M.cash(d)) + '.</p>';
    return tabs('finance', sub || '', tabList) + body;
  }

  /* ---------- Customers ---------- */
  function customers(d) {
    const cs = M.customerStats(d);
    const unhappy = cs.active.filter((c) => Number(c.satisfaction) > 0 && Number(c.satisfaction) <= 6);
    const risk = cs.quiet.map((p) => '<li><b>' + e(p.c.name) + '</b> — no invoice in ' + p.since + ' days (usually every ' + Math.round(p.gap) + ')</li>')
      .concat(unhappy.map((c) => '<li><b>' + e(c.name) + '</b> — satisfaction ' + c.satisfaction + '/10</li>'));
    return '<div class="stack">' + tiles([
      tile('Active customers', U.num(cs.active.length), d.customers.length - cs.active.length + ' inactive'),
      tile('Bought in last 120 days', U.pct(cs.retention), 'Share of active customers'),
      tile('Net Promoter Score', (cs.nps > 0 ? '+' : '') + cs.nps, 'From satisfaction scores · avg ' + cs.avgSat.toFixed(1) + '/10'),
      tile('Top 3 share of revenue', U.pct(cs.top3), cs.top3 > 50 ? '<span class="t-warn">High concentration</span>' : 'Last 12 months', cs.top3 > 50 ? 't-warn' : '')
    ]) +
      '<div class="grid g340">' +
      card('Customers at risk', risk.length ? '<ul class="plain">' + risk.join('') + '</ul>' : empty('No customers look at risk.')) +
      card('Top customers, last 12 months', CH.hbars(cs.per.slice(0, 6).map((p) => ({ label: p.c.name, value: p.rev, display: mc(p.rev) })))) +
      '</div>' + card('All customers', table('customers', d)) + '</div>';
  }

  /* ---------- Sales ---------- */
  const STAGES = ['Lead', 'Qualified', 'Quoted', 'Negotiation'];
  function sales(d) {
    const p = M.pipeline(d), cur = M.monthPL(d, 0).revenue, t = Number(d.settings.monthlyRevenueTarget) || 0;
    const board = '<div class="kanban">' + STAGES.map((st) => {
      const ds = d.deals.filter((x) => x.stage === st).sort((a, b) => b.value - a.value);
      return '<div class="lane"><div class="lane-head"><b>' + st + '</b><span>' + ds.length + ' · ' + mc(U.sum(ds, (x) => x.value)) + '</span></div>' +
        (ds.length ? ds.map((x) => '<div class="deal"><button type="button" class="deal-name" data-act="edit" data-coll="deals" data-id="' + x.id + '">' + e(x.name) + '</button><div class="deal-meta">' + mc(x.value) + (x.customerId ? ' · ' + e(refName(d, 'customers', x.customerId)) : '') + '</div>' +
          '<div class="deal-acts">' + (st !== 'Negotiation' ? '<button type="button" class="mini" data-act="deal-move" data-id="' + x.id + '" data-val="next">Next stage →</button>' : '<button type="button" class="mini good" data-act="deal-move" data-id="' + x.id + '" data-val="Won">Won</button>') +
          '<button type="button" class="mini" data-act="deal-move" data-id="' + x.id + '" data-val="Lost">Lost</button></div></div>').join('') : '<p class="sub small">No deals</p>') + '</div>';
    }).join('') + '</div>';
    return '<div class="stack">' + tiles([
      tile('Open pipeline', mc(p.total), p.open.length + ' deals'),
      tile('Weighted pipeline', mc(p.weighted), 'By stage likelihood'),
      tile('Win rate', U.pct(p.winRate), 'Average won deal ' + mc(p.avgWon)),
      tile('Revenue this month', mc(cur), t ? U.pct(cur / t * 100) + ' of target' : '')
    ]) + card('Pipeline', board, '<button type="button" class="btn primary" data-act="add" data-coll="deals">Add deal</button>') +
      card('All deals', table('deals', d)) + '</div>';
  }

  function marketing(d) {
    const mk = M.marketing(d);
    const ch = mk.channels.length ? '<div class="scroll"><table><thead><tr><th>Channel</th><th class="num">Spend</th><th class="num">Leads</th><th class="num">Cost per lead</th><th class="num">Customers</th><th class="num">Cost per customer</th></tr></thead><tbody>' +
      mk.channels.map((c) => '<tr><td>' + e(c.channel) + '</td><td class="num">' + m(c.spend) + '</td><td class="num">' + U.num(c.leads) + '</td><td class="num">' + m(c.cpl) + '</td><td class="num">' + U.num(c.won) + '</td><td class="num">' + (c.won ? m(c.cac) : '—') + '</td></tr>').join('') + '</tbody></table></div>' : empty('Add campaigns to compare channels.');
    return '<div class="stack">' + tiles([
      tile('Marketing spend', mc(mk.spend), d.campaigns.length + ' campaigns'),
      tile('Leads', U.num(mk.leads), m(mk.cpl) + ' per lead'),
      tile('New customers', U.num(mk.won), U.pct(mk.conversion, 1) + ' of leads'),
      tile('Cost per new customer', m(mk.cac), 'Customer acquisition cost')
    ]) + card('Channels, cheapest per customer first', ch) + card('Campaigns', table('campaigns', d)) + '</div>';
  }

  function products(d) {
    const p = M.products(d);
    return '<div class="stack">' + tiles([
      tile('Products and services', U.num(d.products.length), ''),
      tile('Monthly sales value', mc(p.rev), 'Price × sold per month'),
      tile('Blended margin', U.pct(p.blended, 1), 'Weighted by sales'),
      tile('Low-margin items', U.num(p.low.length), 'Under 30% margin', p.low.length ? 't-warn' : '')
    ]) + card('Sales value by item', CH.hbars(p.rows.slice(0, 8).map((r) => ({ label: r.p.name, value: r.rev, display: mc(r.rev), warn: r.margin < 30 })))) +
      card('Price list', table('products', d)) + '</div>';
  }

  function operations(d) {
    const o = M.operations(d);
    return '<div class="stack">' + tiles([
      tile('On-time completion', U.pct(o.onTimePct), o.done.length + ' jobs done in 90 days', o.onTimePct < 85 ? 't-warn' : ''),
      tile('Rework rate', U.pct(o.reworkPct, 1), 'Jobs needing a return visit'),
      tile('In progress', U.num(o.inProgress.length), o.scheduled.length + ' scheduled · ' + mc(o.wip) + ' of work'),
      tile('Overdue jobs', U.num(o.overdue.length), o.overdue.length ? 'Past due, not done' : 'None', o.overdue.length ? 't-crit' : '')
    ]) + card('Jobs', table('jobs', d)) + '</div>';
  }

  function inventory(d) {
    const i = M.inventory(d);
    return '<div class="stack">' + tiles([
      tile('Stock value', mc(i.value), d.inventory.length + ' items'),
      tile('To reorder', U.num(i.low.length), 'At or below reorder point', i.low.length ? 't-warn' : ''),
      tile('Out of stock', U.num(i.out.length), '', i.out.length ? 't-crit' : '')
    ]) + card('Stock', table('inventory', d)) + '</div>';
  }

  function projects(d) {
    const p = M.projects(d);
    return '<div class="stack">' + tiles([
      tile('Active projects', U.num(p.live.length), ''),
      tile('Budget committed', mc(p.budget), mc(p.spent) + ' spent'),
      tile('At risk', U.num(p.risky.length), 'Status or spend ahead of progress', p.risky.length ? 't-warn' : ''),
      tile('Past due date', U.num(p.late.length), '', p.late.length ? 't-crit' : '')
    ]) + card('Projects', table('projects', d)) + '</div>';
  }

  function tasks(d) {
    const t = M.tasks(d);
    return '<div class="stack">' + tiles([
      tile('Open tasks', U.num(t.open.length), ''),
      tile('Overdue', U.num(t.overdue.length), '', t.overdue.length ? 't-crit' : ''),
      tile('Due in 7 days', U.num(t.dueSoon.length), ''),
      tile('High priority open', U.num(t.open.filter((x) => x.priority === 'High').length), '')
    ]) + card('Tasks', table('tasks', d)) + '<p class="sub small">Tip: "Create task" on any dashboard alert adds it here.</p></div>';
  }

  function assets(d) {
    const a = M.assets(d);
    return '<div class="stack">' + tiles([
      tile('Assets recorded', U.num(d.assets.length), ''),
      tile('Purchase value', mc(a.value), ''),
      tile('Running costs', m(a.monthly) + '/mo', 'Vehicles, subscriptions and more'),
      tile('Due in 30 days', U.num(a.dueSoon.length), 'Services, renewals, registrations', a.dueSoon.some((x) => x.u < 0) ? 't-crit' : a.dueSoon.length ? 't-warn' : '')
    ]) + card('Asset register', table('assets', d)) + '</div>';
  }

  function people(d) {
    const p = M.people(d);
    return '<div class="stack">' + tiles([
      tile('Headcount', U.num(p.headcount), 'Turnover ' + U.pct(p.turnover) + ' over 12 months'),
      tile('Annual wage cost', mc(p.wage), U.pct(p.wagePct) + ' of revenue'),
      tile('Revenue per person', mc(p.revPerHead), 'Annualised'),
      tile('Leave balance', U.num(p.leave) + ' days', 'Annual leave owed'),
      tile('Reviews overdue', U.num(p.reviewsOverdue.length), '', p.reviewsOverdue.length ? 't-warn' : ''),
      tile('Certificates', U.num(p.certsExpired.length) + ' expired', p.certsSoon.length + ' expiring in 30 days', p.certsExpired.length ? 't-crit' : '')
    ]) + card('Team', table('staff', d)) + '</div>';
  }

  function compliance(d) {
    const c = M.compliance(d);
    return '<div class="stack">' + tiles([
      tile('Overdue', U.num(c.overdue.length), c.overdue.map((x) => e(x.item)).join(', ') || 'Nothing overdue', c.overdue.length ? 't-crit' : ''),
      tile('Due in 30 days', U.num(c.due30.length), '', c.due30.length ? 't-warn' : ''),
      tile('Open items', U.num(c.open.length), ''),
      tile('Completed', U.num(d.compliance.length - c.open.length), '')
    ]) + card('Compliance register', table('compliance', d)) + '<p class="sub small">Tick an item to mark it done. If it repeats, the next one is added with its new due date.</p></div>';
  }

  function risks(d) {
    const r = M.risks(d);
    // 5x5 heat map: likelihood rows (5 at top), impact columns
    let grid = '<div class="heat" role="img" aria-label="Risk heat map"><div class="heat-y">Likelihood</div><div class="heat-grid">';
    for (let L = 5; L >= 1; L--) {
      for (let I = 1; I <= 5; I++) {
        const n = d.risks.filter((x) => parseInt(x.likelihood, 10) === L && parseInt(x.impact, 10) === I).length;
        const sc = L * I, cls = sc >= 15 ? 'h' : sc >= 8 ? 'm' : 'l';
        grid += '<div class="cell ' + cls + '">' + (n ? '<b>' + n + '</b>' : '') + '</div>';
      }
    }
    grid += '</div><div class="heat-x">Impact →</div></div>';
    return '<div class="stack">' + tiles([
      tile('Risks recorded', U.num(d.risks.length), ''),
      tile('High risks', U.num(r.high.length), 'Score 15 or more', r.high.length ? 't-crit' : ''),
      tile('Without a control', U.num(r.noControl.length), '', r.noControl.length ? 't-warn' : ''),
      tile('Reviews overdue', U.num(r.overdueReview.length), '')
    ]) + card('Risk register', table('risks', d)) + card('Heat map', grid + '<p class="sub small">Score = likelihood × impact. 15+ is high, 8 to 14 medium. Numbers show how many risks sit in each square.</p>') + '</div>';
  }

  function strategy(d) {
    const g = M.goals(d);
    return '<div class="stack">' + tiles([
      tile('Active goals', U.num(g.live.length), g.done + ' completed'),
      tile('On track', U.pct(g.onTrackPct), ''),
      tile('Average progress', U.pct(g.avgProgress), '')
    ]) + card('Goals', table('goals', d)) + '</div>';
  }

  function documents(d) {
    const cats = {}; d.documents.forEach((x) => { cats[x.category] = (cats[x.category] || 0) + 1; });
    const stale = d.documents.filter((x) => U.until(x.updated) < -365);
    return '<div class="stack">' + tiles([
      tile('Documents', U.num(d.documents.length), Object.keys(cats).map((k) => cats[k] + ' ' + k).join(' · ')),
      tile('SOPs written', U.num(cats.SOP || 0), 'Standard operating procedures'),
      tile('Not reviewed in 12 months', U.num(stale.length), '', stale.length ? 't-warn' : '')
    ]) + card('Library', table('documents', d)) + '<p class="sub small">Store the files where you already keep them (Google Drive, OneDrive, Dropbox) and paste the share link here.</p></div>';
  }

  /* ---------- Assistant ---------- */
  function assistant(d) {
    if (!UI.chat.length) UI.chat.push({ who: 'ai', text: 'Hi' + (d.settings.ownerName ? ' ' + d.settings.ownerName : '') + '. ' + ASSIST.answer(d, 'summary') });
    return '<section class="card chat-card"><div><h2>Ask about your business</h2><p class="sub">Answers are worked out from the records in this app. (In the SaaS version, an AI model will handle open-ended questions.)</p></div>' +
      '<div class="chat" aria-live="polite">' + UI.chat.map((c) => '<div class="msg ' + c.who + '">' + e(c.text) + '</div>').join('') + '</div>' +
      '<div class="chips">' + ASSIST.SUGGESTED.map((q) => '<button type="button" class="chip" data-act="ask" data-val="' + e(q) + '">' + e(q) + '</button>').join('') + '</div>' +
      '<form class="ask-row" data-act="ask-form"><label class="sr-only" for="ask-input">Your question</label><input id="ask-input" type="text" autocomplete="off" placeholder="e.g. What do we owe suppliers?"><button type="submit" class="btn primary">Ask</button></form></section>';
  }

  /* ---------- Settings ---------- */
  function settings(d) {
    const s = d.settings;
    const f = (key, label, type, help, extra) => '<label class="field"><span>' + e(label) + '</span><input name="' + key + '" type="' + (type || 'text') + '" value="' + e(s[key]) + '"' + (extra || '') + '>' + (help ? '<small>' + e(help) + '</small>' : '') + '</label>';
    const w = s.weights || {};
    const weights = Object.keys(M.AREA_LABELS).map((k) => '<label class="field"><span>' + e(M.AREA_LABELS[k]) + '</span><input name="w_' + k + '" type="number" min="0" max="100" value="' + e(w[k]) + '"></label>').join('');
    return '<div class="stack">' +
      '<form class="card" data-act="settings-form"><h2>Business details and targets</h2><div class="form-grid">' +
        f('businessName', 'Business name') + f('ownerName', 'Your first name') + f('industry', 'Industry') +
        f('monthlyRevenueTarget', 'Monthly revenue target ($)', 'number', '', ' min="0" step="100"') +
        f('grossMarginTarget', 'Gross margin target (%)', 'number', '', ' min="0" max="100"') +
        f('cashBuffer', 'Minimum cash buffer ($)', 'number', 'Alerts fire if the forecast dips below this.', ' min="0" step="100"') +
      '</div><h2 class="mt">Cash forecast assumptions</h2><div class="form-grid">' +
        f('openingBalance', 'Opening bank balance ($)', 'number', 'Balance before the first transaction in the app.', ' step="0.01"') +
        f('weeklyFixedCosts', 'Weekly fixed costs ($)', 'number', 'Wages, rent and other regular costs not entered as bills.', ' min="0" step="100"') +
        f('expectedWeeklyReceipts', 'Expected weekly receipts from new work ($)', 'number', 'Used from week 5, after current invoices are collected.', ' min="0" step="100"') +
        f('expectedWeeklySupplierCosts', 'Expected weekly supplier costs ($)', 'number', 'Used from week 5.', ' min="0" step="100"') +
      '</div><h2 class="mt">Health score weights</h2><p class="sub">How much each area counts towards the overall score. They do not need to add up to 100.</p><div class="form-grid">' + weights + '</div>' +
      '<div class="form-actions"><button type="submit" class="btn primary">Save settings</button></div></form>' +
      accountCard(d) +
      '<section class="card"><h2>Your data</h2><p class="sub">Everything is saved, encrypted, in this browser on this device (' + Math.round(STORE.sizeBytes() / 1024) + ' KB used of about 5,000 KB). Clearing your browser data deletes it, so export a backup now and then. Backups are not encrypted: keep them somewhere safe.</p>' +
        '<div class="btn-row"><button type="button" class="btn primary" data-act="export">Export backup (.json)</button>' +
        '<label class="btn ghost file-btn">Import backup<input type="file" accept="application/json,.json" data-act="import"></label>' +
        '<button type="button" class="btn ghost" data-act="export-csv">Export all tables (.csv)</button></div>' +
        '<h2 class="mt">Start again</h2><p class="sub">' + (d.meta.sample ? 'You are looking at sample data for a fictional business.' : 'You are using your own data.') + '</p>' +
        '<div class="btn-row"><button type="button" class="btn ghost" data-act="reset-sample">Reset to sample data</button><button type="button" class="btn danger" data-act="start-empty">Clear everything and start with my own data</button></div></section>' +
      '</div>';
  }

  function search(d, q) {
    const hits = M.search(d, q);
    const route = {}; MODULES.forEach((mo) => (mo.colls || []).forEach((c) => { route[c] = mo.id + (mo.id === 'finance' ? '/' + c : ''); }));
    return card('Results for "' + q + '"', hits.length ? '<ul class="plain results">' + hits.map((h) => '<li><button type="button" class="link-btn" data-act="edit" data-coll="' + h.coll + '" data-id="' + h.r.id + '">' + e(h.title || '(untitled)') + '</button> <span class="sub small">' + e(SCHEMA[h.coll].singular) + ' · <a href="#/' + route[h.coll] + '">' + e(SCHEMA[h.coll].label) + '</a></span></li>').join('') + '</ul>' : empty('Nothing found.'));
  }

  function accountCard(d) {
    const u = (G.VAULT && VAULT.user()) || {};
    return '<section class="card"><h2>Account and security</h2><p class="sub">Signed in as <b>' + e(u.name || '') + '</b> (' + e(u.email || '') + '). Your password encrypts the data on this device and is never stored or sent anywhere.</p>' +
      '<form data-act="password-form" class="form-grid" autocomplete="off"><input type="text" name="username" value="' + e(u.email || '') + '" autocomplete="username" hidden>' +
      '<label class="field"><span>Current password</span><input name="current" type="password" autocomplete="current-password" required></label>' +
      '<label class="field"><span>New password (10+ characters)</span><input name="next" type="password" autocomplete="new-password" minlength="10" required></label>' +
      '<label class="field"><span>Confirm new password</span><input name="confirm" type="password" autocomplete="new-password" required></label>' +
      '<div class="field"><span>&nbsp;</span><button type="submit" class="btn ghost">Change password</button></div></form>' +
      '<form data-act="autolock-form" class="form-grid"><label class="field"><span>Sign out automatically after (minutes without activity)</span><select name="autoLockMinutes">' + [5, 15, 30, 60, 120, 0].map((n) => '<option value="' + n + '"' + (Number(d.settings.autoLockMinutes) === n ? ' selected' : '') + '>' + (n ? n + ' minutes' : 'Never') + '</option>').join('') + '</select></label>' +
      '<div class="field"><span>&nbsp;</span><button type="submit" class="btn ghost">Save</button></div></form></section>';
  }
  const G = typeof window !== 'undefined' ? window : globalThis;

  /* ---------- Online store ---------- */
  function store(d, sub) {
    const on = M.online(d), seo = M.seo(d);
    const tabList = [['', 'Overview'], ['catalogue', 'Catalogue'], ['discounts', 'Discount codes'], ['storefront', 'Storefront and publishing']];
    let body;
    if (sub === 'catalogue') body = card('', table('products', d)) + '<p class="sub small">Turn on "Sell on the online store" for an item to give it a photo, description and Stripe payment link. The same list appears under Products and pricing.</p>';
    else if (sub === 'discounts') body = card('', table('discounts', d)) + '<p class="sub small">Codes are applied at Stripe checkout. In Stripe create a coupon and a promotion code with the same code, and turn on "Allow promotion codes" for your Payment Links.</p>';
    else if (sub === 'storefront') body = storefrontPanel(d);
    else {
      const ch = on.change == null ? 'No sales in the 30 days before' : (on.change >= 0 ? '▲ ' : '▼ ') + U.pct(Math.abs(on.change)) + ' on previous 30 days';
      const fix = on.missingLink.length + on.outOfStock.length + on.noImage.length;
      body = '<div class="stack">' + tiles([
        tile('Online sales, 30 days', mc(on.rev30), ch, on.change != null && on.change < 0 ? 't-warn' : ''),
        tile('Orders, 30 days', U.num(on.orders30), 'Average order ' + m(on.aov)),
        tile('To fulfil', U.num(on.toFulfil.length), on.toFulfil.length ? 'Oldest ' + on.oldestDays + ' days' : 'All done', on.oldestDays > 2 ? 't-crit' : on.toFulfil.length ? 't-warn' : ''),
        tile('Items on the store', U.num(on.live.length), fix ? fix + ' issues to fix' : 'Ready to sell', fix ? 't-warn' : ''),
        tile('Website checklist', seo.score + '%', seo.passed + ' of ' + seo.checks.length + ' done', seo.score < 70 ? 't-warn' : '')
      ]) +
      '<div class="grid g340">' + card('Online sales by week', CH.bars(on.weeks, { label: 'Online sales by week' })) +
        card('Best sellers, last 90 days', on.top.length ? CH.hbars(on.top.slice(0, 6).map((t) => ({ label: t.name, value: t.rev, display: mc(t.rev) + ' · ' + t.qty }))) : empty('No online sales yet.')) + '</div>' +
      card('Before customers can buy', (on.missingLink.length || on.outOfStock.length || on.noImage.length) ? '<ul class="plain">' +
        (on.missingLink.length ? '<li><b>No Stripe payment link</b> (store shows "Ask about this"): ' + on.missingLink.map((p) => '<button type="button" class="link-btn" data-act="edit" data-coll="products" data-id="' + p.id + '">' + e(p.name) + '</button>').join(', ') + '</li>' : '') +
        (on.outOfStock.length ? '<li><b>Out of stock</b>: ' + on.outOfStock.map((p) => '<button type="button" class="link-btn" data-act="edit" data-coll="products" data-id="' + p.id + '">' + e(p.name) + '</button>').join(', ') + '</li>' : '') +
        (on.noImage.length ? '<li><b>No photo</b> (a coloured placeholder is shown): ' + on.noImage.map((p) => '<button type="button" class="link-btn" data-act="edit" data-coll="products" data-id="' + p.id + '">' + e(p.name) + '</button>').join(', ') + '</li>' : '') + '</ul>' : empty('Every item is ready to sell.'), link('store/storefront', 'Preview the store')) +
      '</div>';
    }
    return tabs('store', sub || '', tabList) + body;
  }

  function storefrontPanel(d) {
    const html = STOREFRONT.build(d, { preview: true });
    const kb = Math.round(html.length / 1024);
    return '<div class="stack">' +
      card('Preview', '<p class="sub">This is the page customers will see, built from your website settings, published pages, items marked for sale online and reviews chosen for the store. Nothing else from the app is included.</p>' +
        '<div class="btn-row" style="margin:12px 0"><button type="button" class="btn primary" data-act="sf-download">Download store page (index.html)</button><button type="button" class="btn ghost" data-act="sf-copy">Copy the page code</button><button type="button" class="btn ghost" data-act="sf-open">Open in a new tab</button><span class="sub small" style="margin:0">' + kb + ' KB</span></div>' +
        '<div class="sf-frame"><iframe title="Store preview" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms allow-modals" srcdoc="' + e(html) + '"></iframe></div>') +
      card('Publish it on GitHub Pages (free)', '<ol class="steps">' +
        '<li>Click <b>Download store page</b> above. You get a file called <code>index.html</code>.</li>' +
        '<li>In your GitHub repository, open the <code>store</code> folder (or choose <b>Add file → Upload files</b> and type <code>store/</code> before the name to create it), upload the file and click <b>Commit changes</b>.</li>' +
        '<li>Make sure GitHub Pages is on (<b>Settings → Pages</b>, deploy from <code>main</code>). The store appears at <code>https://YOUR-NAME.github.io/REPOSITORY/store/</code> within a minute or two.</li>' +
        '<li>Paste that address into <a href="#/website/settings">Website settings → Store web address</a> so links shared on social media show a proper preview.</li>' +
        '<li>Whenever you change products, prices or pages, download and upload the page again.</li></ol>' +
        '<p class="sub">Using your own domain (like <code>www.yourbusiness.com.au</code>) is set up in GitHub Pages settings. Any other web host that accepts a single HTML file works too.</p>') +
      card('Taking payments with Stripe', '<ol class="steps">' +
        '<li>Create a free Stripe account at <a href="https://stripe.com/au" target="_blank" rel="noopener">stripe.com/au</a> and finish the business details so you can receive payouts.</li>' +
        '<li>For each item you sell, open <b>Payment Links → New</b>, add the product and price, and turn on <b>collect shipping address</b> for physical products and <b>allow promotion codes</b> if you use discount codes.</li>' +
        '<li>For digital products, set the confirmation page to your download link, or choose to show a message.</li>' +
        '<li>Copy each link (it starts with <code>https://buy.stripe.com/</code>) into the item\'s <b>Stripe Payment Link</b> field in the Catalogue.</li>' +
        '<li>Stripe emails you and the customer a receipt for every sale. Bring sales into the app from <a href="#/orders">Orders → Import from Stripe</a>.</li></ol>') +
      card('Receiving enquiries and bookings', '<p class="sub">Booking and quote requests from the store open the customer\'s email app addressed to <b>' + e(d.site.email || 'your email (not set)') + '</b>. To receive them without the customer\'s email app, create a free form at a form service such as Formspree and paste its address into <a href="#/website/settings">Website settings → Form address</a>. Add each request to <a href="#/enquiries">Enquiries and bookings</a> to track it.</p>') +
      '</div>';
  }

  function orders(d) {
    const on = M.online(d);
    const ip = UI.importPreview;
    const importer = '<details class="importer"' + (ip ? ' open' : '') + '><summary>Import payments from Stripe (.csv)</summary><p class="sub">In Stripe, open <b>Payments</b>, click <b>Export</b>, choose the date range and download the CSV. Then choose the file here. Payments already imported are skipped.</p>' +
      '<label class="btn ghost file-btn">Choose Stripe CSV file<input type="file" accept=".csv,text/csv" data-act="stripe-csv"></label>' +
      (ip ? '<div class="import-preview"><p><b>' + ip.rows.length + '</b> new payments ready to import' + (ip.dupes ? ', ' + ip.dupes + ' already imported' : '') + (ip.skipped ? ', ' + ip.skipped + ' skipped (failed or not payments)' : '') + '.</p>' +
        (ip.rows.length ? '<div class="scroll"><table><thead><tr><th>Date</th><th>Customer</th><th>Item</th><th class="num">Amount</th><th>Status</th></tr></thead><tbody>' + ip.rows.slice(0, 8).map((r) => '<tr><td>' + U.fmtDate(r.date) + '</td><td>' + e(r.customerName) + '</td><td>' + e(refName(d, 'products', r.productId) || r.notes || '—') + '</td><td class="num">' + m(r.total) + '</td><td>' + e(r.status) + '</td></tr>').join('') + '</tbody></table></div>' + (ip.rows.length > 8 ? '<p class="sub small">…and ' + (ip.rows.length - 8) + ' more.</p>' : '') : '') +
        '<div class="btn-row">' + (ip.rows.length ? '<button type="button" class="btn primary" data-act="stripe-import">Import ' + ip.rows.length + ' orders</button>' : '') + '<button type="button" class="btn ghost" data-act="stripe-cancel">Cancel</button></div></div>' : '') + '</details>';
    return '<div class="stack">' + tiles([
      tile('To fulfil', U.num(on.toFulfil.length), on.toFulfil.length ? 'Oldest ' + on.oldestDays + ' days' : 'All done', on.oldestDays > 2 ? 't-crit' : on.toFulfil.length ? 't-warn' : ''),
      tile('Awaiting payment', U.num(on.awaiting.length), ''),
      tile('Online sales, 30 days', mc(on.rev30), on.orders30 + ' orders · average ' + m(on.aov)),
      tile('Refunds, 90 days', U.num(on.refunds90.length), mc(U.sum(on.refunds90, (o) => o.total)))
    ]) + card('Orders', importer + table('orders', d)) + '<p class="sub small">Paid orders add a bank transaction and take physical items out of the stock shown on the store. Refunding or cancelling reverses both.</p></div>';
  }

  function enquiries(d) {
    const q = M.enquiries(d);
    return '<div class="stack">' + tiles([
      tile('New, not answered', U.num(q.fresh.length), q.fresh.length ? 'Oldest ' + q.oldest + ' days' : 'All answered', q.oldest > 1 ? 't-crit' : q.fresh.length ? 't-warn' : ''),
      tile('Open enquiries', U.num(q.open.length), mc(q.openValue) + ' estimated'),
      tile('Win rate', U.pct(q.winRate), 'Booked or won, of closed')
    ]) + card('Enquiries and bookings', table('enquiries', d)) + '<p class="sub small">"Add to pipeline" creates a deal in Sales pipeline so bigger quotes are tracked to a close.</p></div>';
  }

  function website(d, sub) {
    const seo = M.seo(d);
    const tabList = [['', 'Overview'], ['settings', 'Website settings'], ['pages', 'Pages']];
    let body;
    if (sub === 'pages') body = card('', table('pages', d));
    else if (sub === 'settings') body = siteForm(d);
    else {
      const so = M.social(d), rv = M.reviews(d);
      body = '<div class="stack">' + tiles([
        tile('Website checklist', seo.score + '%', seo.passed + ' of ' + seo.checks.length + ' done', seo.score < 70 ? 't-warn' : ''),
        tile('Published pages', U.num(d.pages.filter((p) => p.published === 'Yes').length), ''),
        tile('Average rating', rv.count ? rv.avg.toFixed(1) + ' ★' : '—', rv.count + ' reviews'),
        tile('Social reach, 30 days', U.num(so.reach30), so.p30.length + ' posts')
      ]) +
      card('Website checklist', '<ul class="checklist">' + seo.checks.map((c) => '<li class="' + (c.ok ? 'ok' : 'todo') + '"><span class="tick" aria-hidden="true">' + (c.ok ? '✓' : '!') + '</span><span>' + e(c.text) + '</span>' + (c.ok ? '<span class="sr-only">done</span>' : '<a href="#/' + c.route + '">' + e(c.fix) + '</a>') + '</li>').join('') + '</ul>', link('store/storefront', 'Preview the store')) + '</div>';
    }
    return tabs('website', sub || '', tabList) + body;
  }

  function siteForm(d) {
    const s = d.site;
    const f = (key, label, type, help, extra) => '<label class="field' + (type === 'textarea' ? ' wide' : '') + '"><span>' + e(label) + '</span>' + (type === 'textarea' ? '<textarea name="' + key + '" rows="3">' + e(s[key]) + '</textarea>' : '<input name="' + key + '" type="' + (type || 'text') + '" value="' + e(s[key]) + '"' + (extra || '') + '>') + (help ? '<small>' + e(help) + '</small>' : '') + '</label>';
    return '<form class="card" data-act="site-form"><h2>Brand and home page</h2><div class="form-grid">' +
      f('storeName', 'Store name') + f('tagline', 'Tagline') + f('heroTitle', 'Home page headline') + f('heroText', 'Home page intro', 'textarea') +
      '<label class="field"><span>Brand colour</span><input name="brandColor" type="color" value="' + e(s.brandColor) + '"></label><label class="field"><span>Highlight colour</span><input name="accentColor" type="color" value="' + e(s.accentColor) + '"></label>' +
      f('announcement', 'Announcement bar', 'text', 'Shown across the top of the store. Leave blank to hide.') + f('shippingNote', 'Shipping note on product pages') +
      '</div><h2 class="mt">Contact details</h2><div class="form-grid">' +
      f('email', 'Email', 'email') + f('phone', 'Phone') + f('address', 'Address') + f('hours', 'Opening hours') + f('serviceArea', 'Service area') + f('abn', 'ABN') + f('licence', 'Licence or accreditation') +
      '</div><h2 class="mt">Social and Google</h2><div class="form-grid">' +
      f('facebook', 'Facebook page link', 'url') + f('instagram', 'Instagram link', 'url') + f('linkedin', 'LinkedIn link', 'url') + f('google', 'Google Business profile or reviews link', 'url') +
      '</div><h2 class="mt">Search engines and publishing</h2><div class="form-grid">' +
      f('metaDescription', 'Search description', 'textarea', 'What Google shows under your name. Aim for 70–160 characters (now ' + String(s.metaDescription || '').length + ').') +
      f('siteUrl', 'Store web address', 'url', 'Once published, e.g. https://yourname.github.io/business-organiser/store/') +
      f('enquiryEndpoint', 'Form address (optional)', 'url', 'From a form service such as Formspree. Without it, enquiries open the customer\'s email app.') +
      '</div><div class="form-actions"><button type="submit" class="btn primary">Save website settings</button> <a class="btn ghost" href="#/store/storefront">Preview the store</a></div></form>';
  }

  function social(d) {
    const so = M.social(d);
    const next = d.posts.filter((p) => p.status !== 'Posted' && U.until(p.date) >= -1).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);
    return '<div class="stack">' + tiles([
      tile('Posts, 30 days', U.num(so.p30.length), so.sinceLast != null ? 'Last post ' + (so.sinceLast === 0 ? 'today' : so.sinceLast + ' days ago') : 'No posts yet'),
      tile('Reach, 30 days', U.num(so.reach30), U.num(so.clicks30) + ' clicks'),
      tile('Planned, next 14 days', U.num(so.upcoming.length), so.missed.length ? '<span class="t-crit">' + so.missed.length + ' missed</span>' : ''),
      tile('Click rate', so.reach30 ? U.pct(so.clicks30 / so.reach30 * 100, 1) : '—', 'Clicks ÷ reach')
    ]) + '<div class="grid g340">' +
      card('Coming up', next.length ? '<ul class="plain timeline">' + next.map((p) => '<li><b>' + U.fmtDate(p.date) + '</b> · ' + e(p.channel) + ' · ' + pill(STATUS.post(p).cls, STATUS.post(p).text) + '<br>' + e(p.title) + ' <button type="button" class="link-btn" data-act="edit" data-coll="posts" data-id="' + p.id + '">Edit</button>' + (p.status !== 'Posted' ? ' <button type="button" class="link-btn" data-act="post-done" data-id="' + p.id + '">Mark posted</button>' : '') + '</li>').join('') + '</ul>' : empty('Nothing planned. Add a post idea.')) +
      card('Reach by channel (all posted)', so.byChannel.length ? CH.hbars(so.byChannel.map((c) => ({ label: c.label, value: c.value, display: U.num(c.value) + ' · ' + c.posts + ' posts' }))) : empty('No posts recorded yet.')) +
      '</div>' + card('All posts', table('posts', d)) + '</div>';
  }

  function reviewsPage(d) {
    const r = M.reviews(d);
    return '<div class="stack">' + tiles([
      tile('Average rating', r.count ? r.avg.toFixed(1) + ' ★' : '—', r.count + ' reviews · last 90 days ' + (r.recent.length ? r.recentAvg.toFixed(1) : '—')),
      tile('Five-star share', U.pct(r.fivePct), ''),
      tile('Need a reply', U.num(r.unanswered.length), 'From the last 60 days', r.unanswered.some((x) => Number(x.rating) <= 3) ? 't-crit' : r.unanswered.length ? 't-warn' : ''),
      tile('Shown on the store', U.num(r.onSite.length), 'Choose 3 or more')
    ]) + '<div class="grid g340">' + card('Ratings', CH.hbars(r.dist.map((x, i) => ({ label: x.label, value: x.value, warn: i >= 2 })))) +
      card('Replying well', '<ul class="plain"><li>Reply to every review within 2 days, good or bad.</li><li>Thank them by name and mention the job.</li><li>For a poor review, apologise, explain what you have changed and offer to talk offline.</li><li>Paste your reply into the review here so the app knows it is done.</li></ul>') + '</div>' +
      card('All reviews', table('reviews', d)) + '</div>';
  }

  (typeof window !== 'undefined' ? window : globalThis).VIEWS = {
    store, orders, enquiries, website, social, reviews: reviewsPage,
    dashboard, finance, customers, sales, marketing, products, operations, inventory, projects, tasks, assets, people, compliance, risks, strategy, documents, assistant, settings, search, alerts: alertsPage
  };
  (typeof window !== 'undefined' ? window : globalThis).UI = UI;
})();
