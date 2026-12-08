/* Every number the app shows is calculated here from the records. Global: M */
(function () {
  const isOpenInvoice = (i) => i.status === 'Sent';
  const isOpenBill = (b) => b.status !== 'Paid';
  const NON_PL = ['Tax']; // GST/BAS and income tax payments are not business expenses in the P&L
  const STAGE_PROB = { Lead: 0.1, Qualified: 0.25, Quoted: 0.5, Negotiation: 0.75 };

  const M = {};

  M.cash = (d) => (Number(d.settings.openingBalance) || 0) + U.sum(d.transactions, (t) => (t.type === 'Income' ? 1 : -1) * (Number(t.amount) || 0));

  /** Profit and loss for a date range (accrual: invoices and bills by their date, plus manual bank items). */
  M.pl = (d, start, end) => {
    const s = U.iso(start), e = U.iso(end);
    const revenue = U.sum(d.invoices.filter((i) => i.status !== 'Draft' && U.inRange(i.issueDate, s, e)), (i) => i.amount)
      + U.sum(d.transactions.filter((t) => t.type === 'Income' && !t.invoiceId && U.inRange(t.date, s, e)), (t) => t.amount);
    const costs = d.bills.filter((b) => U.inRange(b.issueDate, s, e) && !NON_PL.includes(b.category)).map((b) => ({ cat: b.category, amt: b.amount }))
      .concat(d.transactions.filter((t) => t.type === 'Expense' && !t.billId && !NON_PL.includes(t.category) && U.inRange(t.date, s, e)).map((t) => ({ cat: t.category, amt: t.amount })));
    const cos = U.sum(costs.filter((c) => c.cat === 'Cost of sales'), (c) => c.amt);
    const overheads = U.sum(costs.filter((c) => c.cat !== 'Cost of sales'), (c) => c.amt);
    const gross = revenue - cos, net = gross - overheads;
    return { revenue, cos, gross, overheads, net, gm: revenue ? gross / revenue * 100 : 0, nm: revenue ? net / revenue * 100 : 0 };
  };
  M.monthPL = (d, offset) => M.pl(d, U.monthStart(offset || 0), U.monthEnd(offset || 0));
  M.quarterPL = (d) => M.pl(d, U.addDays(U.today(), -90), U.today());

  M.revenueByMonth = (d, months) => {
    const out = [];
    for (let m = -(months - 1); m <= 0; m++) out.push({ label: U.monthLabel(U.monthStart(m)), value: M.monthPL(d, m).revenue, current: m === 0 });
    return out;
  };

  M.monthPace = () => {
    const t = U.today(); const days = U.monthEnd(0).getDate();
    return t.getDate() / days;
  };

  M.receivables = (d) => {
    const open = d.invoices.filter(isOpenInvoice);
    const buckets = [['Not yet due', 0], ['1 to 30 days', 0], ['31 to 60 days', 0], ['Over 60 days', 0]];
    let overdue = 0, over60 = 0, over60count = 0, overdueCount = 0;
    open.forEach((i) => {
      const late = -U.until(i.dueDate);
      const amt = Number(i.amount) || 0;
      if (late <= 0) buckets[0][1] += amt;
      else {
        overdue += amt; overdueCount++;
        if (late <= 30) buckets[1][1] += amt;
        else if (late <= 60) buckets[2][1] += amt;
        else { buckets[3][1] += amt; over60 += amt; over60count++; }
      }
    });
    const total = U.sum(open, (i) => i.amount);
    const rev90 = M.pl(d, U.addDays(U.today(), -90), U.today()).revenue;
    return { open, total, overdue, overdueCount, over60, over60count, buckets, debtorDays: rev90 ? Math.round(total / (rev90 / 90)) : 0 };
  };

  M.payables = (d, days) => {
    const open = d.bills.filter(isOpenBill);
    const soon = open.filter((b) => U.until(b.dueDate) <= (days || 14));
    return { open, total: U.sum(open, (b) => b.amount), soon, soonTotal: U.sum(soon, (b) => b.amount) };
  };

  /** 13-week cash forecast. Returns 14 balances: today, then the end of each week. */
  M.forecast = (d, opts) => {
    const o = opts || {};
    const s = d.settings;
    const weeks = new Array(13).fill(0);
    const wk = (dateStr, late) => { const u = U.until(dateStr); if (u == null) return -1; if (u < 0) return late; return Math.floor(u / 7); };
    d.invoices.filter(isOpenInvoice).forEach((i) => { const w = wk(i.dueDate, o.collectOverdue ? 0 : 2); if (w >= 0 && w < 13) weeks[w] += Number(i.amount) || 0; });
    d.bills.filter(isOpenBill).forEach((b) => { const w = wk(b.dueDate, 0); if (w >= 0 && w < 13) weeks[w] -= Number(b.amount) || 0; });
    for (let w = 0; w < 13; w++) {
      weeks[w] -= Number(s.weeklyFixedCosts) || 0;
      if (w >= 4) weeks[w] += (Number(s.expectedWeeklyReceipts) || 0) - (Number(s.expectedWeeklySupplierCosts) || 0);
      if (o.extraWeekly && w >= (o.extraFrom || 0)) weeks[w] -= Number(o.extraWeekly) || 0;
    }
    const out = [M.cash(d)];
    weeks.forEach((v) => out.push(out[out.length - 1] + v));
    const min = Math.min(...out); const minWeek = out.indexOf(min);
    return { points: out, min, minWeek, end: out[13] };
  };

  M.runwayWeeks = (d) => {
    const weekly = (Number(d.settings.weeklyFixedCosts) || 0) + (Number(d.settings.expectedWeeklySupplierCosts) || 0);
    return weekly ? M.cash(d) / weekly : 99;
  };

  M.pipeline = (d) => {
    const open = d.deals.filter((x) => STAGE_PROB[x.stage] != null);
    const won = d.deals.filter((x) => x.stage === 'Won'), lost = d.deals.filter((x) => x.stage === 'Lost');
    const byStage = Object.keys(STAGE_PROB).map((st) => { const ds = open.filter((x) => x.stage === st); return { stage: st, count: ds.length, value: U.sum(ds, (x) => x.value) }; });
    return {
      open, total: U.sum(open, (x) => x.value), weighted: U.sum(open, (x) => (Number(x.value) || 0) * STAGE_PROB[x.stage]), byStage,
      winRate: won.length + lost.length ? won.length / (won.length + lost.length) * 100 : 0,
      avgWon: won.length ? U.sum(won, (x) => x.value) / won.length : 0, wonValue: U.sum(won, (x) => x.value)
    };
  };

  M.customerStats = (d) => {
    const active = d.customers.filter((c) => c.status === 'Active');
    const yearAgo = U.offset(-365), recent = U.offset(-120);
    const per = active.map((c) => {
      const inv = d.invoices.filter((i) => i.customerId === c.id && i.status !== 'Draft').map((i) => i.issueDate).sort();
      const rev = U.sum(d.invoices.filter((i) => i.customerId === c.id && i.status !== 'Draft' && i.issueDate >= yearAgo), (i) => i.amount);
      let gap = null;
      if (inv.length >= 3) gap = U.daysBetween(U.parse(inv[0]), U.parse(inv[inv.length - 1])) / (inv.length - 1);
      const last = inv[inv.length - 1];
      return { c, rev, last, since: last ? -U.until(last) : null, gap, count: inv.length };
    });
    const total = U.sum(per, (p) => p.rev);
    const sorted = per.slice().sort((a, b) => b.rev - a.rev);
    const top3 = total ? U.sum(sorted.slice(0, 3), (p) => p.rev) / total * 100 : 0;
    const buying = per.filter((p) => p.last && p.last >= recent).length;
    const retention = active.length ? buying / active.length * 100 : 0;
    const quiet = per.filter((p) => p.count >= 3 && p.since != null && p.since > Math.max(45, (p.gap || 30) * 2.2));
    const scores = active.map((c) => Number(c.satisfaction)).filter((x) => Number.isFinite(x) && x > 0);
    const avgSat = scores.length ? U.sum(scores) / scores.length : 0;
    const promoters = scores.filter((x) => x >= 9).length, detractors = scores.filter((x) => x <= 6).length;
    const nps = scores.length ? Math.round((promoters - detractors) / scores.length * 100) : 0;
    return { active, per: sorted, total, top3, retention, quiet, avgSat, nps };
  };

  M.marketing = (d) => {
    const spend = U.sum(d.campaigns, (c) => c.spend), leads = U.sum(d.campaigns, (c) => c.leads), won = U.sum(d.campaigns, (c) => c.customersWon);
    const byChannel = {};
    d.campaigns.forEach((c) => { const b = byChannel[c.channel] || (byChannel[c.channel] = { channel: c.channel, spend: 0, leads: 0, won: 0 }); b.spend += Number(c.spend) || 0; b.leads += Number(c.leads) || 0; b.won += Number(c.customersWon) || 0; });
    const channels = Object.values(byChannel).map((b) => Object.assign(b, { cpl: b.leads ? b.spend / b.leads : 0, cac: b.won ? b.spend / b.won : 0 })).sort((a, b) => (a.cac || 1e9) - (b.cac || 1e9));
    return { spend, leads, won, cpl: leads ? spend / leads : 0, cac: won ? spend / won : 0, conversion: leads ? won / leads * 100 : 0, channels };
  };

  M.products = (d) => {
    const rows = d.products.map((p) => ({ p, rev: (Number(p.price) || 0) * (Number(p.unitsSoldMonth) || 0), margin: Number(p.price) ? (1 - (Number(p.unitCost) || 0) / Number(p.price)) * 100 : 0 }));
    const rev = U.sum(rows, (r) => r.rev);
    const blended = rev ? U.sum(rows, (r) => r.rev * r.margin) / rev : 0;
    return { rows: rows.sort((a, b) => b.rev - a.rev), rev, blended, low: rows.filter((r) => r.margin < 30) };
  };

  M.operations = (d) => {
    const since = U.offset(-90);
    const done = d.jobs.filter((j) => j.status === 'Done' && j.completedDate && j.completedDate >= since);
    const onTime = done.filter((j) => !j.dueDate || j.completedDate <= j.dueDate).length;
    const overdue = d.jobs.filter((j) => j.status !== 'Done' && U.until(j.dueDate) < 0);
    const rework = done.filter((j) => j.rework === 'Yes').length;
    return {
      done, onTimePct: done.length ? onTime / done.length * 100 : 100, reworkPct: done.length ? rework / done.length * 100 : 0, overdue,
      inProgress: d.jobs.filter((j) => j.status === 'In progress'), scheduled: d.jobs.filter((j) => j.status === 'Scheduled'),
      wip: U.sum(d.jobs.filter((j) => j.status !== 'Done'), (j) => j.value)
    };
  };

  M.inventory = (d) => {
    const low = d.inventory.filter((i) => (Number(i.qty) || 0) <= (Number(i.reorderPoint) || 0));
    return { low, out: d.inventory.filter((i) => (Number(i.qty) || 0) <= 0), value: U.sum(d.inventory, (i) => (Number(i.qty) || 0) * (Number(i.unitCost) || 0)) };
  };

  M.tasks = (d) => {
    const open = d.tasks.filter((t) => t.status !== 'Done');
    return { open, overdue: open.filter((t) => U.until(t.dueDate) < 0), dueSoon: open.filter((t) => { const u = U.until(t.dueDate); return u != null && u >= 0 && u <= 7; }) };
  };

  M.projects = (d) => {
    const live = d.projects.filter((p) => p.status !== 'Done');
    const late = live.filter((p) => U.until(p.dueDate) < 0);
    const risky = live.filter((p) => p.status === 'At risk' || (Number(p.budget) && Number(p.spent) / Number(p.budget) * 100 > (Number(p.progress) || 0) + 15));
    return { live, late, risky, budget: U.sum(live, (p) => p.budget), spent: U.sum(live, (p) => p.spent) };
  };

  M.assets = (d) => {
    const dueSoon = [];
    d.assets.forEach((a) => {
      [['nextServiceDate', 'Service or renewal'], ['registrationDue', 'Registration']].forEach(([k, what]) => {
        const u = U.until(a[k]); if (u != null && u <= 30) dueSoon.push({ a, what, date: a[k], u });
      });
    });
    return { dueSoon, value: U.sum(d.assets, (a) => a.cost), monthly: U.sum(d.assets, (a) => a.monthlyCost) };
  };

  M.people = (d) => {
    const active = d.staff.filter((s) => s.status !== 'Left');
    const leftYear = d.staff.filter((s) => s.status === 'Left' && U.until(s.leftDate) >= -365).length;
    const wage = U.sum(active, (s) => s.annualCost);
    // Annualise revenue when there is less than a year of history
    const rev12 = M.pl(d, U.addDays(U.today(), -365), U.today()).revenue;
    const first = d.invoices.map((i) => i.issueDate).filter(Boolean).sort()[0];
    const daysOfData = first ? U.clamp(-U.until(first), 30, 365) : 365;
    const annualRevenue = rev12 * 365 / daysOfData;
    const reviewsOverdue = active.filter((s) => U.until(s.reviewDue) < 0);
    const certsExpired = active.filter((s) => s.certExpiry && U.until(s.certExpiry) < 0);
    const certsSoon = active.filter((s) => { const u = U.until(s.certExpiry); return u != null && u >= 0 && u <= 30; });
    return {
      active, headcount: active.length, wage, turnover: active.length ? leftYear / (active.length + leftYear / 2) * 100 : 0,
      wagePct: annualRevenue ? wage / annualRevenue * 100 : 0, revPerHead: active.length ? annualRevenue / active.length : 0,
      reviewsOverdue, certsExpired, certsSoon, leave: U.sum(active, (s) => s.leaveDays)
    };
  };

  M.compliance = (d) => {
    const open = d.compliance.filter((c) => c.status !== 'Done');
    return { open, overdue: open.filter((c) => U.until(c.dueDate) < 0), due30: open.filter((c) => { const u = U.until(c.dueDate); return u != null && u >= 0 && u <= 30; }) };
  };

  M.risks = (d) => {
    const score = (r) => (parseInt(r.likelihood, 10) || 0) * (parseInt(r.impact, 10) || 0);
    return { high: d.risks.filter((r) => score(r) >= 15), noControl: d.risks.filter((r) => !String(r.control || '').trim()), overdueReview: d.risks.filter((r) => U.until(r.reviewDate) < 0), score };
  };

  M.goals = (d) => {
    const live = d.goals.filter((g) => g.status !== 'Done');
    const onTrack = live.filter((g) => g.status === 'On track').length;
    return { live, onTrackPct: live.length ? onTrack / live.length * 100 : 100, avgProgress: live.length ? U.sum(live, (g) => g.progress) / live.length : 0, done: d.goals.length - live.length };
  };

  /* ---------- Online ---------- */
  const isValidOrder = (o) => o.status === 'Paid' || o.status === 'Fulfilled';
  const BUYABLE = (p) => p.online === 'Yes' && p.type !== 'Booking or quote';
  const hasLink = (p) => /^https:\/\//i.test(p.stripeLink || '');

  M.online = (d) => {
    const valid = d.orders.filter(isValidOrder);
    const inDays = (o, from, to) => { const u = U.until(o.date); return u != null && u <= -from && u > -to; };
    const last30 = valid.filter((o) => inDays(o, 0, 30)), prev30 = valid.filter((o) => inDays(o, 30, 60));
    const rev30 = U.sum(last30, (o) => o.total), revPrev = U.sum(prev30, (o) => o.total);
    const toFulfil = d.orders.filter((o) => o.status === 'Paid').sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    const awaiting = d.orders.filter((o) => o.status === 'New');
    const live = d.products.filter((p) => p.online === 'Yes');
    const top = {};
    valid.filter((o) => inDays(o, 0, 90)).forEach((o) => { const k = o.productId || '-'; top[k] = top[k] || { id: k, qty: 0, rev: 0 }; top[k].qty += Number(o.qty) || 1; top[k].rev += Number(o.total) || 0; });
    const weeks = [];
    for (let w = 7; w >= 0; w--) {
      const ws = valid.filter((o) => { const u = -U.until(o.date); return u >= w * 7 && u < (w + 1) * 7; });
      weeks.push({ label: w === 0 ? 'This wk' : w + 'w ago', value: U.sum(ws, (o) => o.total), current: w === 0 });
    }
    return {
      last30, rev30, revPrev, orders30: last30.length, aov: last30.length ? rev30 / last30.length : 0,
      change: revPrev ? (rev30 - revPrev) / revPrev * 100 : null,
      toFulfil, oldestDays: toFulfil.length ? -U.until(toFulfil[0].date) : 0, awaiting,
      refunds90: d.orders.filter((o) => o.status === 'Refunded' && U.until(o.date) > -90),
      live, missingLink: live.filter((p) => BUYABLE(p) && !hasLink(p)),
      outOfStock: live.filter((p) => p.type === 'Physical product' && (Number(p.stockQty) || 0) <= 0),
      lowStock: live.filter((p) => p.type === 'Physical product' && (Number(p.stockQty) || 0) > 0 && (Number(p.stockQty) || 0) <= 5),
      noImage: live.filter((p) => !p.image),
      top: Object.values(top).sort((a, b) => b.rev - a.rev).map((t) => Object.assign(t, { name: refName(d, 'products', t.id) || 'Other' })),
      weeks
    };
  };

  M.enquiries = (d) => {
    const fresh = d.enquiries.filter((x) => x.status === 'New');
    const closed = d.enquiries.filter((x) => ['Won', 'Booked', 'Lost'].includes(x.status));
    const won = closed.filter((x) => x.status !== 'Lost');
    return { fresh, oldest: fresh.length ? Math.max(...fresh.map((x) => -U.until(x.date))) : 0, open: d.enquiries.filter((x) => !['Won', 'Booked', 'Lost'].includes(x.status)), winRate: closed.length ? won.length / closed.length * 100 : 0, openValue: U.sum(d.enquiries.filter((x) => !['Won', 'Booked', 'Lost'].includes(x.status)), (x) => x.value) };
  };

  M.reviews = (d) => {
    const r = d.reviews;
    const avg = r.length ? U.sum(r, (x) => x.rating) / r.length : 0;
    const recent = r.filter((x) => U.until(x.date) > -90);
    const unanswered = r.filter((x) => !String(x.response || '').trim() && U.until(x.date) > -60);
    const dist = [5, 4, 3, 2, 1].map((n) => ({ label: n + ' star' + (n > 1 ? 's' : ''), value: r.filter((x) => Number(x.rating) === n).length }));
    return { count: r.length, avg, recentAvg: recent.length ? U.sum(recent, (x) => x.rating) / recent.length : 0, recent, unanswered, fivePct: r.length ? r.filter((x) => Number(x.rating) === 5).length / r.length * 100 : 0, dist, onSite: r.filter((x) => x.showOnSite === 'Yes') };
  };

  M.social = (d) => {
    const posted = d.posts.filter((p) => p.status === 'Posted');
    const p30 = posted.filter((p) => U.until(p.date) > -30 && U.until(p.date) <= 0);
    const lastPosted = posted.map((p) => p.date).sort().pop();
    return {
      p30, reach30: U.sum(p30, (p) => p.reach), clicks30: U.sum(p30, (p) => p.clicks),
      upcoming: d.posts.filter((p) => p.status !== 'Posted' && U.until(p.date) >= 0 && U.until(p.date) <= 14),
      missed: d.posts.filter((p) => p.status === 'Scheduled' && U.until(p.date) < 0),
      sinceLast: lastPosted ? -U.until(lastPosted) : null,
      byChannel: Object.values(posted.reduce((acc, p) => { const c = acc[p.channel] || (acc[p.channel] = { label: p.channel, value: 0, posts: 0, clicks: 0 }); c.value += Number(p.reach) || 0; c.posts++; c.clicks += Number(p.clicks) || 0; return acc; }, {})).sort((a, b) => b.value - a.value)
    };
  };

  /** Website checklist: things that help customers and search engines. */
  M.seo = (d) => {
    const s = d.site, C = [];
    const add = (ok, text, route, fix) => C.push({ ok: !!ok, text, route, fix });
    const md = String(s.metaDescription || '');
    add(s.storeName && s.tagline, 'Store name and tagline are filled in', 'website/settings', 'Add them in Website settings');
    add(md.length >= 70 && md.length <= 160, 'Search description is 70–160 characters (now ' + md.length + ')', 'website/settings', 'Edit the search description');
    add(s.email && s.phone, 'Contact email and phone are shown', 'website/settings', 'Add contact details');
    add(s.address || s.serviceArea, 'Address or service area is shown', 'website/settings', 'Add your area');
    add(s.facebook || s.instagram || s.linkedin || s.google, 'At least one social or Google Business link', 'website/settings', 'Add social links');
    add(/^https:\/\//i.test(s.siteUrl || ''), 'Store web address is set (used for sharing previews)', 'website/settings', 'Add the address once published');
    const live = d.products.filter((p) => p.online === 'Yes');
    add(live.length > 0, 'At least one product or service is for sale online', 'store/catalogue', 'Turn on "Sell on the online store"');
    const noSummary = live.filter((p) => !String(p.summary || '').trim());
    add(live.length && !noSummary.length, 'Every online item has a short description' + (noSummary.length ? ' (' + noSummary.length + ' missing)' : ''), 'store/catalogue', 'Add descriptions');
    const noImg = live.filter((p) => !p.image);
    add(live.length && !noImg.length, 'Every online item has a photo' + (noImg.length ? ' (' + noImg.length + ' missing)' : ''), 'store/catalogue', 'Upload photos');
    const noLink = live.filter((p) => BUYABLE(p) && !hasLink(p));
    add(!noLink.length, 'Every item for sale has a Stripe payment link' + (noLink.length ? ' (' + noLink.length + ' missing)' : ''), 'store/catalogue', 'Paste payment links');
    const pages = d.pages.filter((p) => p.published === 'Yes');
    const has = (re) => pages.some((p) => re.test(p.title + ' ' + p.slug));
    add(has(/about/i), 'There is an About page', 'website/pages', 'Add an About page');
    add(has(/privacy/i) && has(/terms/i), 'Privacy policy and terms are published', 'website/pages', 'Add privacy and terms pages');
    add(has(/ship|deliver|return|refund/i) || !live.some((p) => p.type === 'Physical product'), 'Shipping and returns are explained', 'website/pages', 'Add a shipping page');
    add(d.reviews.filter((r) => r.showOnSite === 'Yes').length >= 3, 'At least 3 reviews are shown on the store', 'reviews', 'Choose reviews to show');
    const passed = C.filter((c) => c.ok).length;
    return { checks: C, passed, score: C.length ? Math.round(passed / C.length * 100) : 0 };
  };

  /* ---------- Business Health Score ---------- */
  const AREA_LABELS = { cash: 'Cash and liquidity', profit: 'Profitability', growth: 'Growth', customers: 'Customers', operations: 'Operations', people: 'People', compliance: 'Compliance and risk', strategy: 'Strategy', online: 'Online presence' };
  const AREA_ROUTES = { cash: 'finance', profit: 'finance', growth: 'sales', customers: 'customers', operations: 'operations', people: 'people', compliance: 'compliance', strategy: 'strategy', online: 'website' };

  M.health = (d) => {
    const s = d.settings;
    const out = {};
    // Cash
    const runway = M.runwayWeeks(d), fc = M.forecast(d), buf = Number(s.cashBuffer) || 0;
    let cash = U.clamp(50 + (buf ? (fc.min - buf) / buf * 150 : 25) + Math.min(20, runway * 2));
    let cashNote = 'Forecast low ' + U.money(fc.min, { compact: true }) + ' in week ' + fc.minWeek + ' vs ' + U.money(buf, { compact: true }) + ' buffer; ' + U.num(Math.round(runway * 10) / 10) + ' weeks of costs in the bank';
    if (fc.min < 0) { cash = Math.min(cash, 10); cashNote = 'Forecast goes negative in week ' + fc.minWeek; }
    out.cash = { score: cash, note: cashNote };
    // Profitability (last 90 days, steadier than a part month)
    const q = M.quarterPL(d);
    const tgt = Number(s.grossMarginTarget) || 40;
    out.profit = q.revenue ? { score: U.clamp(62 + (q.gm - tgt) * 3 + (q.nm > 0 ? 15 : -20) + Math.min(10, q.nm)), note: 'Gross margin ' + U.pct(q.gm, 1) + ' (target ' + tgt + '%), net ' + U.pct(q.nm, 1) + ', last 90 days' } : { score: 50, note: 'No revenue recorded in the last 90 days' };
    // Growth
    const mtd = M.monthPL(d, 0).revenue, target = Number(s.monthlyRevenueTarget) || 0;
    const pace = target ? mtd / (target * M.monthPace()) : 1;
    const pipe = M.pipeline(d);
    const cover = target ? pipe.weighted / target : 1;
    out.growth = { score: U.clamp(U.clamp(pace * 85) * 0.6 + U.clamp(cover * 60) * 0.4), note: U.pct(pace * 100) + ' of target pace this month; weighted pipeline ' + U.money(pipe.weighted, { compact: true }) };
    // Customers
    const cs = M.customerStats(d), ar = M.receivables(d);
    const overdueShare = ar.total ? ar.overdue / ar.total : 0;
    out.customers = { score: U.clamp(cs.retention * 0.55 + (1 - overdueShare) * 20 + cs.avgSat * 2.5 - cs.quiet.length * 4 - (cs.top3 > 50 ? 5 : 0)), note: U.pct(cs.retention) + ' bought in the last 120 days; ' + cs.quiet.length + ' gone quiet; ' + U.money(ar.overdue, { compact: true }) + ' overdue' };
    // Operations
    const op = M.operations(d), inv = M.inventory(d), tk = M.tasks(d);
    out.operations = { score: U.clamp(op.onTimePct * 0.75 + 25 - op.reworkPct * 0.5 - op.overdue.length * 4 - inv.low.length * 2 - tk.overdue.length * 2), note: U.pct(op.onTimePct) + ' of jobs on time; ' + op.overdue.length + ' jobs overdue; ' + inv.low.length + ' stock items to reorder' };
    // People
    const pp = M.people(d);
    out.people = pp.headcount ? { score: U.clamp(100 - pp.reviewsOverdue.length * 10 - pp.certsExpired.length * 18 - pp.certsSoon.length * 6 - Math.max(0, pp.turnover - 10) * 0.8), note: pp.reviewsOverdue.length + (pp.reviewsOverdue.length === 1 ? ' review' : ' reviews') + ' overdue; ' + pp.certsExpired.length + (pp.certsExpired.length === 1 ? ' certificate' : ' certificates') + ' expired; turnover ' + U.pct(pp.turnover) } : { score: 70, note: 'No team members recorded' };
    // Compliance and risk
    const cp = M.compliance(d), rk = M.risks(d);
    const soon14 = cp.due30.filter((c) => U.until(c.dueDate) <= 14).length;
    out.compliance = { score: U.clamp(100 - cp.overdue.length * 18 - soon14 * 7 - rk.high.length * 6 - rk.noControl.length * 8), note: cp.overdue.length + ' overdue; ' + cp.due30.length + ' due in 30 days; ' + rk.high.length + ' high risks' };
    // Strategy
    const gl = M.goals(d);
    out.strategy = gl.live.length ? { score: U.clamp(gl.onTrackPct * 0.75 + gl.avgProgress * 0.35), note: U.pct(gl.onTrackPct) + ' of goals on track; average progress ' + U.pct(gl.avgProgress) } : { score: 60, note: 'No active goals set' };

    // Online presence
    const on = M.online(d), rv = M.reviews(d), so = M.social(d), seo = M.seo(d), eq = M.enquiries(d);
    if (!on.live.length && !rv.count && !d.posts.length) out.online = { score: 60, note: 'Online selling and presence not set up yet' };
    else {
      const ratingScore = rv.count ? U.clamp((rv.avg - 3) / 2 * 100) : 60;
      const activity = U.clamp(so.p30.length * 25);
      const late = on.toFulfil.filter((o) => -U.until(o.date) > 2).length + eq.fresh.filter((x) => -U.until(x.date) > 1).length;
      const responsive = U.clamp(100 - rv.unanswered.length * 12 - late * 15);
      out.online = { score: U.clamp(seo.score * 0.3 + ratingScore * 0.3 + activity * 0.15 + responsive * 0.25),
        note: 'Website checklist ' + seo.score + '%; rating ' + (rv.count ? rv.avg.toFixed(1) + '★' : 'none yet') + '; ' + rv.unanswered.length + ' reviews to answer; ' + so.p30.length + ' posts in 30 days' };
    }

    const weights = s.weights || {};
    let tw = 0, total = 0;
    const areas = Object.keys(AREA_LABELS).map((k) => {
      const w = Number(weights[k]) || 0; tw += w; total += out[k].score * w;
      return { key: k, label: AREA_LABELS[k], route: AREA_ROUTES[k], score: Math.round(out[k].score), note: out[k].note, weight: w };
    });
    return { score: Math.round(tw ? total / tw : 0), areas };
  };
  M.AREA_LABELS = AREA_LABELS;

  /* ---------- Alerts ---------- */
  M.alerts = (d) => {
    const A = [];
    const add = (key, level, route, title, body, task) => A.push({ key, level, route, title, body, task: task || title });
    const s = d.settings;

    M.compliance(d).overdue.forEach((c) => add('comp-over-' + c.id, 'crit', 'compliance', c.item + ' is overdue', 'Was due ' + U.fmtDate(c.dueDate) + (c.owner ? '. Owner: ' + c.owner : '') + '.', 'Complete: ' + c.item));
    M.compliance(d).due30.forEach((c) => { const u = U.until(c.dueDate); add('comp-due-' + c.id + '-' + c.dueDate, u <= 14 ? 'crit' : 'warn', 'compliance', c.item + ' due in ' + u + ' days', 'Due ' + U.fmtDate(c.dueDate) + (c.owner ? '. Owner: ' + c.owner : '') + '.', 'Prepare: ' + c.item); });

    const fc = M.forecast(d);
    if (fc.min < (Number(s.cashBuffer) || 0)) add('cash-buffer', fc.min < 0 ? 'crit' : 'warn', 'finance', 'Cash forecast dips below your ' + U.money(s.cashBuffer, { compact: true }) + ' buffer', 'Lowest point ' + U.money(fc.min) + ' in week ' + fc.minWeek + '. Chase overdue invoices or delay spending.', 'Plan for cash low point in week ' + fc.minWeek);

    const ar = M.receivables(d);
    if (ar.over60count) {
      const names = Array.from(new Set(ar.open.filter((i) => -U.until(i.dueDate) > 60).map((i) => refName(d, 'customers', i.customerId)))).join(', ');
      add('ar-60-' + ar.over60count + '-' + Math.round(ar.over60), 'warn', 'finance', ar.over60count + ' invoice' + (ar.over60count > 1 ? 's are' : ' is') + ' over 60 days late (' + U.money(ar.over60) + ')', 'Owed by ' + names + '.', 'Chase invoices over 60 days: ' + names);
    }
    const pay = M.payables(d, 7);
    const lateBills = pay.open.filter((b) => U.until(b.dueDate) < 0);
    if (lateBills.length) add('ap-late-' + lateBills.length, 'warn', 'finance', lateBills.length + ' bill' + (lateBills.length > 1 ? 's' : '') + ' overdue (' + U.money(U.sum(lateBills, (b) => b.amount)) + ')', 'Pay or agree new terms with ' + lateBills.map((b) => b.supplier).join(', ') + '.');

    M.customerStats(d).quiet.forEach((p) => add('quiet-' + p.c.id + '-' + p.last, 'warn', 'customers', p.c.name + ' has gone quiet', 'No invoice in ' + p.since + ' days; they usually buy every ' + Math.round(p.gap) + ' days.', 'Call ' + p.c.name + ' to check in'));

    M.inventory(d).low.forEach((i) => add('stock-' + i.id + '-' + i.qty, (Number(i.qty) || 0) <= 0 ? 'crit' : 'warn', 'inventory', i.name + ((Number(i.qty) || 0) <= 0 ? ' is out of stock' : ' is low (' + i.qty + ' left)'), 'Reorder point is ' + i.reorderPoint + (i.supplier ? '. Supplier: ' + i.supplier : '') + '.', 'Reorder ' + i.name));

    M.operations(d).overdue.forEach((j) => add('job-' + j.id + '-' + j.dueDate, 'warn', 'operations', 'Job overdue: ' + j.title, (refName(d, 'customers', j.customerId) || 'No customer') + ', was due ' + U.fmtDate(j.dueDate) + '.', 'Finish job: ' + j.title));

    M.assets(d).dueSoon.forEach((x) => add('asset-' + x.a.id + '-' + x.what + '-' + x.date, x.u < 0 ? 'crit' : 'info', 'assets', x.what + (x.u < 0 ? ' overdue: ' : ' due: ') + x.a.name, U.fmtDate(x.date) + (x.a.assignedTo ? '. Assigned to ' + x.a.assignedTo : '') + '.', x.what + ': ' + x.a.name));

    const pp = M.people(d);
    pp.certsExpired.forEach((s2) => add('cert-x-' + s2.id + '-' + s2.certExpiry, 'crit', 'people', s2.name + "'s " + (s2.certification || 'certificate') + ' has expired', 'Expired ' + U.fmtDate(s2.certExpiry) + '.', 'Renew ' + (s2.certification || 'certificate') + ' for ' + s2.name));
    pp.certsSoon.forEach((s2) => add('cert-s-' + s2.id + '-' + s2.certExpiry, 'info', 'people', s2.name + "'s " + (s2.certification || 'certificate') + ' expires soon', 'Expires ' + U.fmtDate(s2.certExpiry) + '.', 'Renew ' + (s2.certification || 'certificate') + ' for ' + s2.name));
    pp.reviewsOverdue.forEach((s2) => add('review-' + s2.id + '-' + s2.reviewDue, 'info', 'people', 'Performance review overdue: ' + s2.name, 'Was due ' + U.fmtDate(s2.reviewDue) + '.', 'Hold review with ' + s2.name));

    const rk = M.risks(d);
    rk.high.filter((r) => !String(r.control || '').trim()).forEach((r) => add('risk-' + r.id, 'warn', 'risks', 'High risk with no control: ' + r.title, 'Add an action and an owner to reduce it.', 'Add control for risk: ' + r.title));

    M.projects(d).late.forEach((p) => add('proj-' + p.id + '-' + p.dueDate, 'warn', 'projects', 'Project past its due date: ' + p.name, 'Was due ' + U.fmtDate(p.dueDate) + ', ' + (p.progress || 0) + '% complete.'));
    const tk = M.tasks(d);
    if (tk.overdue.length) add('tasks-over-' + tk.overdue.length, 'info', 'tasks', tk.overdue.length + ' task' + (tk.overdue.length > 1 ? 's are' : ' is') + ' overdue', tk.overdue.slice(0, 3).map((t) => t.title).join('; ') + (tk.overdue.length > 3 ? '…' : ''));

    // Online
    const on = M.online(d);
    if (on.toFulfil.length) add('orders-fulfil-' + on.toFulfil.map((o) => o.id).join('.'), on.oldestDays > 2 ? 'crit' : 'warn', 'orders', on.toFulfil.length + ' online order' + (on.toFulfil.length > 1 ? 's' : '') + ' to fulfil', 'Oldest is ' + on.oldestDays + ' day' + (on.oldestDays === 1 ? '' : 's') + ' old: ' + on.toFulfil.slice(0, 3).map((o) => o.number + ' ' + o.customerName).join(', ') + (on.toFulfil.length > 3 ? '…' : '') + '.', 'Fulfil ' + on.toFulfil.length + ' online orders');
    on.awaiting.filter((o) => -U.until(o.date) >= 2).forEach((o) => add('order-wait-' + o.id, 'info', 'orders', o.number + ' is still waiting for payment', o.customerName + ', ' + U.money(o.total) + ', created ' + U.fmtDate(o.date) + '.', 'Follow up payment for ' + o.number));
    M.enquiries(d).fresh.forEach((x) => { const age = -U.until(x.date); add('enq-' + x.id, age > 1 ? 'crit' : 'warn', 'enquiries', 'New ' + String(x.type || 'enquiry').toLowerCase() + ' request from ' + x.name, (refName(d, 'products', x.productId) ? refName(d, 'products', x.productId) + '. ' : '') + (age ? 'Waiting ' + age + ' day' + (age > 1 ? 's' : '') + '.' : 'Received today.'), 'Reply to ' + x.name + ' about their ' + String(x.type || 'enquiry').toLowerCase()); });
    M.reviews(d).unanswered.forEach((r) => add('review-' + r.id, Number(r.rating) <= 3 ? 'crit' : 'info', 'reviews', r.rating + '-star ' + r.platform + ' review from ' + r.customer + ' needs a reply', '"' + String(r.text || '').slice(0, 90) + '"', 'Reply to ' + r.customer + "'s review"));
    on.outOfStock.forEach((p) => add('online-oos-' + p.id + '-' + p.stockQty, 'warn', 'store/catalogue', p.name + ' is out of stock on your store', 'Customers cannot buy it until you add stock.', 'Restock ' + p.name));
    on.lowStock.forEach((p) => add('online-low-' + p.id + '-' + p.stockQty, 'info', 'store/catalogue', p.name + ' has only ' + p.stockQty + ' left online', 'Reorder or lower the amount advertised.', 'Restock ' + p.name));
    if (on.missingLink.length) add('online-links-' + on.missingLink.length, 'info', 'store/catalogue', on.missingLink.length + ' item' + (on.missingLink.length > 1 ? 's' : '') + ' for sale without a Stripe payment link', 'The store shows "Ask about this" instead of "Buy now" for: ' + on.missingLink.map((p) => p.name).join(', ') + '.', 'Create Stripe Payment Links');
    d.discounts.filter((z) => z.showOnSite === 'Yes' && U.until(z.endDate) >= 0 && U.until(z.endDate) <= 7).forEach((z) => add('disc-end-' + z.id + '-' + z.endDate, 'info', 'store/discounts', 'Discount ' + z.code + ' ends in ' + U.until(z.endDate) + ' days', 'It is advertised on your store. Extend it or let it lapse.'));
    const so = M.social(d);
    so.missed.forEach((p) => add('post-missed-' + p.id, 'warn', 'social', 'Scheduled post not marked as posted: ' + String(p.title).slice(0, 50), p.channel + ', planned for ' + U.fmtDate(p.date) + '.', 'Post: ' + String(p.title).slice(0, 60)));
    if (so.sinceLast != null && so.sinceLast > 14) add('social-quiet-' + so.sinceLast, 'info', 'social', 'No social posts for ' + so.sinceLast + ' days', 'Regular posts keep you visible. Plan one for this week.', 'Plan a social post');

    const rank = { crit: 0, warn: 1, info: 2 };
    return A.filter((a) => d.meta.alerts[a.key] !== 'dismissed').map((a) => Object.assign(a, { tasked: d.meta.alerts[a.key] === 'tasked' })).sort((a, b) => rank[a.level] - rank[b.level]);
  };

  /* ---------- Upcoming dates (next N days) ---------- */
  M.upcoming = (d, days) => {
    const L = [];
    const add = (date, what, area, route, cls) => { const u = U.until(date); if (u != null && u >= 0 && u <= days) L.push({ date, what, area, route, u, cls }); };
    d.compliance.filter((c) => c.status !== 'Done').forEach((c) => add(c.dueDate, c.item, 'Compliance', 'compliance'));
    d.bills.filter(isOpenBill).filter((b) => Number(b.amount) >= 5000).forEach((b) => add(b.dueDate, 'Pay ' + b.supplier + ' (' + U.money(b.amount) + ')', 'Finance', 'finance'));
    d.assets.forEach((a) => { add(a.nextServiceDate, 'Service or renewal: ' + a.name, 'Assets', 'assets'); add(a.registrationDue, 'Registration: ' + a.name, 'Assets', 'assets'); });
    d.staff.filter((s) => s.status !== 'Left').forEach((s) => { add(s.reviewDue, 'Performance review: ' + s.name, 'People', 'people'); add(s.certExpiry, (s.certification || 'Certificate') + ' expires: ' + s.name, 'People', 'people'); });
    d.projects.filter((p) => p.status !== 'Done').forEach((p) => add(p.dueDate, 'Project due: ' + p.name, 'Projects', 'projects'));
    d.goals.filter((g) => g.status !== 'Done').forEach((g) => add(g.dueDate, 'Goal due: ' + g.title, 'Strategy', 'strategy'));
    d.posts.filter((p) => p.status !== 'Posted').forEach((p) => add(p.date, p.channel + ' post: ' + String(p.title).slice(0, 60), 'Social', 'social'));
    d.discounts.filter((z) => z.showOnSite === 'Yes').forEach((z) => add(z.endDate, 'Discount ' + z.code + ' ends', 'Online store', 'store/discounts'));
    d.enquiries.filter((x) => ['New', 'Contacted', 'Quoted', 'Booked'].includes(x.status)).forEach((x) => add(x.preferredDate, (x.status === 'Booked' ? 'Booked: ' : 'Requested date: ') + x.name, 'Enquiries', 'enquiries'));
    return L.sort((a, b) => a.date.localeCompare(b.date));
  };

  /* ---------- Global search ---------- */
  M.search = (d, q) => {
    const term = String(q || '').trim().toLowerCase();
    if (!term) return [];
    const hits = [];
    COLLECTIONS.forEach((coll) => {
      d[coll].forEach((r) => {
        const hay = Object.keys(r).filter((k) => k !== 'id').map((k) => r[k]).join(' ').toLowerCase();
        if (hay.includes(term)) hits.push({ coll, r, title: SCHEMA.title(coll, r) });
      });
    });
    return hits.slice(0, 60);
  };

  (typeof window !== 'undefined' ? window : globalThis).M = M;
})();
