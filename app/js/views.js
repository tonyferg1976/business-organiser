/* Page renderers. Each returns an HTML string; app.js wires up the events. Global: VIEWS, UI */
(function () {
  const e = U.esc, m = U.money, mc = (v) => U.money(v, { compact: true });

  /* Screen state that is not business data (filters, what-ifs, chat). */
  const UI = {
    table: {},
    whatIf: { extra: 0, collect: false },
    chat: []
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
        '<td class="row-act"><button type="button" class="link-btn" data-act="edit" data-coll="' + coll + '" data-id="' + r.id + '">Edit</button></td></tr>';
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
    const verdict = h.score >= 75 ? 'Healthy' : h.score >= 60 ? 'Fair' : 'Needs attention';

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
        tile('Sales pipeline', mc(pipe.total), pipe.open.length + ' open deals · ' + U.pct(pipe.winRate) + ' win rate')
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
      '<section class="card"><h2>Your data</h2><p class="sub">Everything is saved in this browser on this device' + (STORE.isMemoryOnly() ? ' — <b class="t-crit">but this browser is blocking storage, so changes will be lost when you close the page. Export a backup.</b>' : '. Clearing your browser data deletes it, so export a backup now and then.') + '</p>' +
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

  (typeof window !== 'undefined' ? window : globalThis).VIEWS = {
    dashboard, finance, customers, sales, marketing, products, operations, inventory, projects, tasks, assets, people, compliance, risks, strategy, documents, assistant, settings, search, alerts: alertsPage
  };
  (typeof window !== 'undefined' ? window : globalThis).UI = UI;
})();
