/* A rule-based assistant that answers from the app's own data. In the SaaS version this would call an AI model. Global: ASSIST */
(function () {
  const m = (v) => U.money(v);
  const mc = (v) => U.money(v, { compact: true });

  const INTENTS = [
    { re: /\borders?\b|online|\bstore\b|\bshop\b|e-?commerce|fulfil/, fn: online },
    { re: /\breviews\b|rating|reputation|\bstars?\b/, fn: reviews },
    { re: /enquir|booking|\bbook\b|request/, fn: enquiries },
    { re: /social|\bposts?\b|instagram|facebook|linkedin|newsletter|content/, fn: social },
    { re: /\bseo\b|website|search engine|google search/, fn: seo },
    { re: /performance review|staff review|\bstaff\b|\bteam\b|certific/, fn: people },
    { re: /health|score|overall|how (are|is) (we|the business) (doing|going)/, fn: health },
    { re: /cash|runway|bank|forecast|afford|buffer/, fn: cash },
    { re: /overdue|debtor|owe|owing|unpaid|invoice|chase|receivable/, fn: debtors },
    { re: /profit|margin|p&l|p and l|expens|cost/, fn: profit },
    { re: /customer|client|quiet|churn|at risk|concentration|nps/, fn: customers },
    { re: /pipeline|sales|deal|quote|win rate|revenue target|target/, fn: sales },
    { re: /marketing|campaign|lead|ads|cac|channel/, fn: marketing },
    { re: /complian|deadline|bas|gst|tax|licen|insur|regist|due/, fn: compliance },
    { re: /risk/, fn: risks },
    { re: /stock|inventor|reorder/, fn: stock },
    { re: /staff|people|team|review|certif|leave|wage|hr/, fn: people },
    { re: /job|operation|on time|rework/, fn: ops },
    { re: /task|to do|todo/, fn: tasks },
    { re: /goal|strategy|okr/, fn: goals },
    { re: /summar|overview|month|week|brief|update/, fn: summary }
  ];

  function answer(d, q) {
    const text = String(q || '').toLowerCase();
    const hit = INTENTS.find((i) => i.re.test(text));
    if (!hit) return "I can answer questions about cash, overdue invoices, profit, customers, sales, marketing, compliance, risks, stock, people, jobs, tasks and goals — all from the records in this app. Try \"How is cash looking?\" or \"Summarise the business\".";
    return hit.fn(d);
  }

  function health(d) {
    const h = M.health(d);
    const sorted = h.areas.slice().sort((a, b) => a.score - b.score);
    return 'Your Business Health Score is ' + h.score + ' out of 100. Strongest: ' + sorted.slice(-2).reverse().map((a) => a.label + ' (' + a.score + ')').join(' and ') + '. Weakest: ' + sorted.slice(0, 2).map((a) => a.label + ' (' + a.score + ': ' + a.note + ')').join('; ') + '.';
  }

  function cash(d) {
    const c = M.cash(d), f = M.forecast(d), ar = M.receivables(d), buf = Number(d.settings.cashBuffer) || 0;
    let s = 'Cash in the bank is ' + m(c) + ', enough for about ' + Math.round(M.runwayWeeks(d)) + ' weeks of costs. Over the next 13 weeks the forecast low is ' + m(f.min) + ' in week ' + f.minWeek + ', ending at ' + m(f.end) + '. ';
    if (f.min < buf) {
      const f2 = M.forecast(d, { collectOverdue: true });
      s += 'That is below your ' + mc(buf) + ' buffer. Collecting the ' + mc(ar.overdue) + ' of overdue invoices now would lift the low point to ' + m(f2.min) + '.';
    } else s += 'That stays above your ' + mc(buf) + ' buffer.';
    return s + ' (Based on bank transactions, open invoices and bills, and the weekly assumptions in Settings.)';
  }

  function debtors(d) {
    const ar = M.receivables(d);
    if (!ar.open.length) return 'There are no unpaid invoices. Nice.';
    const late = ar.open.filter((i) => U.until(i.dueDate) < 0).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return 'Customers owe ' + m(ar.total) + ' across ' + ar.open.length + ' invoices; ' + m(ar.overdue) + ' is overdue. Debtor days are ' + ar.debtorDays + '. Oldest first: ' +
      late.slice(0, 4).map((i) => i.number + ' ' + refName(d, 'customers', i.customerId) + ' ' + m(i.amount) + ' (' + -U.until(i.dueDate) + ' days late)').join('; ') + (late.length > 4 ? '; and ' + (late.length - 4) + ' more.' : '.');
  }

  function profit(d) {
    const cur = M.monthPL(d, 0), prev = M.monthPL(d, -1), q = M.quarterPL(d);
    return 'Last 90 days: revenue ' + m(q.revenue) + ', gross margin ' + U.pct(q.gm, 1) + ' (target ' + d.settings.grossMarginTarget + '%), net profit ' + m(q.net) + ' (' + U.pct(q.nm, 1) + '). Last month: revenue ' + m(prev.revenue) + ', net ' + m(prev.net) + '. This month so far: revenue ' + m(cur.revenue) + ', net ' + m(cur.net) + '. Figures include GST.';
  }

  function customers(d) {
    const cs = M.customerStats(d);
    let s = 'You have ' + cs.active.length + ' active customers; ' + U.pct(cs.retention) + ' bought in the last 120 days. The top 3 account for ' + U.pct(cs.top3) + ' of the last 12 months\' revenue (' + cs.per.slice(0, 3).map((p) => p.c.name).join(', ') + '). ';
    if (cs.quiet.length) s += 'At risk: ' + cs.quiet.map((p) => p.c.name + ' (no invoice in ' + p.since + ' days, usually every ' + Math.round(p.gap) + ')').join('; ') + '. ';
    const unhappy = cs.active.filter((c) => Number(c.satisfaction) > 0 && Number(c.satisfaction) <= 6);
    if (unhappy.length) s += 'Low satisfaction scores: ' + unhappy.map((c) => c.name + ' (' + c.satisfaction + '/10)').join(', ') + '.';
    return s.trim();
  }

  function sales(d) {
    const p = M.pipeline(d), cur = M.monthPL(d, 0).revenue, t = Number(d.settings.monthlyRevenueTarget) || 0;
    const top = p.open.slice().sort((a, b) => b.value - a.value).slice(0, 3);
    return 'Revenue this month is ' + m(cur) + (t ? ' against a ' + m(t) + ' target (' + U.pct(cur / t * 100) + ', with ' + U.pct(M.monthPace() * 100) + ' of the month gone)' : '') + '. The open pipeline is ' + m(p.total) + ' across ' + p.open.length + ' deals, worth ' + m(p.weighted) + ' weighted by stage. Win rate is ' + U.pct(p.winRate) + '. Biggest open deals: ' + top.map((x) => x.name + ' ' + mc(x.value) + ' (' + x.stage + ')').join('; ') + '.';
  }

  function marketing(d) {
    const mk = M.marketing(d);
    if (!d.campaigns.length) return 'No marketing campaigns are recorded yet.';
    const best = mk.channels.filter((c) => c.won)[0];
    return 'Marketing spend is ' + m(mk.spend) + ' for ' + U.num(mk.leads) + ' leads (' + m(mk.cpl) + ' per lead) and ' + mk.won + ' new customers (' + m(mk.cac) + ' each).' + (best ? ' The cheapest channel per customer is ' + best.channel + ' at ' + m(best.cac) + '.' : '');
  }

  function compliance(d) {
    const c = M.compliance(d);
    const list = c.overdue.concat(c.due30);
    if (!list.length) return 'Nothing is overdue or due in the next 30 days.';
    return (c.overdue.length ? 'Overdue: ' + c.overdue.map((x) => x.item + ' (' + U.fmtDate(x.dueDate) + ')').join('; ') + '. ' : '') +
      (c.due30.length ? 'Due in the next 30 days: ' + c.due30.map((x) => x.item + ' (' + U.fmtDate(x.dueDate) + ')').join('; ') + '.' : '');
  }

  function risks(d) {
    const r = M.risks(d);
    return d.risks.length + ' risks are recorded; ' + r.high.length + ' rate high' + (r.high.length ? ' (' + r.high.map((x) => x.title).join('; ') + ')' : '') + '. ' + (r.noControl.length ? r.noControl.length + ' have no control yet: ' + r.noControl.map((x) => x.title).join('; ') + '.' : 'Every risk has a control.');
  }

  function stock(d) {
    const i = M.inventory(d);
    return 'Stock on hand is worth ' + m(i.value) + '. ' + (i.low.length ? 'Reorder: ' + i.low.map((x) => x.name + ' (' + x.qty + ' left, reorder at ' + x.reorderPoint + ')').join('; ') + '.' : 'Nothing is below its reorder point.');
  }

  function people(d) {
    const p = M.people(d);
    return 'There are ' + p.headcount + ' people on the team, costing ' + m(p.wage) + ' a year (' + U.pct(p.wagePct) + ' of annual revenue). Turnover over 12 months is ' + U.pct(p.turnover) + '. ' +
      (p.reviewsOverdue.length ? 'Reviews overdue: ' + p.reviewsOverdue.map((s) => s.name).join(', ') + '. ' : '') +
      (p.certsExpired.length ? 'Expired certificates: ' + p.certsExpired.map((s) => s.name + ' (' + s.certification + ')').join(', ') + '. ' : '') +
      (p.certsSoon.length ? 'Expiring within 30 days: ' + p.certsSoon.map((s) => s.name + ' (' + s.certification + ')').join(', ') + '.' : '');
  }

  function ops(d) {
    const o = M.operations(d);
    return o.done.length + ' jobs were completed in the last 90 days, ' + U.pct(o.onTimePct) + ' on time, with ' + U.pct(o.reworkPct) + ' needing rework. ' + o.inProgress.length + ' are in progress and ' + o.scheduled.length + ' scheduled (' + m(o.wip) + ' of work). ' + (o.overdue.length ? 'Overdue: ' + o.overdue.map((j) => j.title).join('; ') + '.' : 'None are overdue.');
  }

  function tasks(d) {
    const t = M.tasks(d);
    return t.open.length + ' tasks are open. ' + (t.overdue.length ? 'Overdue: ' + t.overdue.map((x) => x.title + (x.owner ? ' (' + x.owner + ')' : '')).join('; ') + '. ' : '') + (t.dueSoon.length ? 'Due this week: ' + t.dueSoon.map((x) => x.title).join('; ') + '.' : '');
  }

  function goals(d) {
    const g = M.goals(d);
    if (!g.live.length) return 'No active goals are set. Add some in Strategy and goals.';
    return g.live.length + ' active goals, ' + U.pct(g.onTrackPct) + ' on track, average progress ' + U.pct(g.avgProgress) + '. ' + g.live.filter((x) => x.status !== 'On track').map((x) => x.title + ' is ' + String(x.status).toLowerCase() + ' (' + x.progress + '%)').join('; ') + '.';
  }

  function online(d) {
    const o = M.online(d);
    let s = 'Online sales in the last 30 days: ' + m(o.rev30) + ' from ' + o.orders30 + ' orders (average ' + m(o.aov) + ')' + (o.change != null ? ', ' + (o.change >= 0 ? 'up ' : 'down ') + U.pct(Math.abs(o.change)) + ' on the 30 days before' : '') + '. ';
    s += o.toFulfil.length ? o.toFulfil.length + ' to fulfil: ' + o.toFulfil.map((x) => x.number + ' ' + x.customerName).join('; ') + '. ' : 'Nothing is waiting to be fulfilled. ';
    if (o.top.length) s += 'Best sellers (90 days): ' + o.top.slice(0, 3).map((t) => t.name + ' ' + mc(t.rev)).join(', ') + '. ';
    if (o.outOfStock.length) s += 'Out of stock online: ' + o.outOfStock.map((p) => p.name).join(', ') + '. ';
    if (o.missingLink.length) s += o.missingLink.length + ' items need a Stripe payment link before customers can buy them.';
    return s.trim();
  }

  function reviews(d) {
    const r = M.reviews(d);
    if (!r.count) return 'No reviews are recorded yet. Add them under Reviews.';
    return 'Average rating ' + r.avg.toFixed(1) + ' stars from ' + r.count + ' reviews (' + U.pct(r.fivePct) + ' five-star; last 90 days ' + r.recentAvg.toFixed(1) + '). ' + (r.unanswered.length ? 'Needs a reply: ' + r.unanswered.map((x) => x.customer + ' (' + x.rating + '★, ' + x.platform + ')').join('; ') + '.' : 'Every recent review has a reply.');
  }

  function enquiries(d) {
    const q = M.enquiries(d);
    return q.open.length + ' enquiries are open, worth about ' + m(q.openValue) + '. ' + (q.fresh.length ? 'New and not yet answered: ' + q.fresh.map((x) => x.name + ' (' + String(x.type).toLowerCase() + (x.preferredDate ? ', wants ' + U.fmtDate(x.preferredDate) : '') + ')').join('; ') + '. ' : '') + 'Win rate on closed enquiries is ' + U.pct(q.winRate) + '.';
  }

  function social(d) {
    const so = M.social(d);
    return so.p30.length + ' posts in the last 30 days reached ' + U.num(so.reach30) + ' people and got ' + U.num(so.clicks30) + ' clicks. ' + (so.byChannel.length ? 'Biggest reach: ' + so.byChannel[0].label + '. ' : '') + (so.upcoming.length ? 'Planned for the next 2 weeks: ' + so.upcoming.map((p) => p.channel + ' on ' + U.fmtDate(p.date)).join('; ') + '. ' : 'Nothing planned for the next 2 weeks. ') + (so.missed.length ? so.missed.length + ' scheduled posts were not marked as posted.' : '');
  }

  function seo(d) {
    const s = M.seo(d);
    const todo = s.checks.filter((c) => !c.ok);
    return 'The website checklist is ' + s.score + '% complete (' + s.passed + ' of ' + s.checks.length + '). ' + (todo.length ? 'Still to do: ' + todo.map((c) => c.text.replace(/ \(.*\)$/, '')).join('; ') + '.' : 'Everything is ticked off.');
  }

  function summary(d) {
    const h = M.health(d), cur = M.monthPL(d, 0), al = M.alerts(d);
    return 'Health score ' + h.score + '/100. Cash ' + m(M.cash(d)) + '. Revenue this month ' + m(cur.revenue) + ' of a ' + m(d.settings.monthlyRevenueTarget) + ' target. ' +
      al.length + ' alerts need attention' + (al.length ? ', most urgent: ' + al.slice(0, 3).map((a) => a.title).join('; ') : '') + '.';
  }

  const SUGGESTED = ['Summarise the business', 'How is cash looking?', 'How are online sales going?', 'Who owes us money?', 'Any new enquiries?', 'How are our reviews?', "What's due in the next 30 days?", 'What should I fix on the website?'];

  (typeof window !== 'undefined' ? window : globalThis).ASSIST = { answer, SUGGESTED };
})();
