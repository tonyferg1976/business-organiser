/* Sample data for a fictional business, built relative to today so it always looks current. Global: SEED */
(function () {
  function build() {
    const R = U.rng(20261207);
    const pick = (arr) => arr[Math.floor(R() * arr.length)];
    const between = (a, b) => Math.round(a + R() * (b - a));
    const off = U.offset;
    let n = 0;
    const id = (p) => p + '_' + (++n).toString(36);

    const settings = {
      businessName: 'Ridgeline Electrical (sample)',
      ownerName: 'Sam',
      industry: 'Electrical contracting',
      openingBalance: 0,
      cashBuffer: 140000,
      monthlyRevenueTarget: 160000,
      grossMarginTarget: 40,
      weeklyFixedCosts: 12500,
      expectedWeeklyReceipts: 35000,
      expectedWeeklySupplierCosts: 20000,
      weights: { cash: 20, profit: 15, growth: 15, customers: 10, operations: 10, people: 10, compliance: 10, strategy: 10 }
    };

    // ---- Customers
    const custDefs = [
      ['Coastline Strata Group', 'Strata', 'Mel Harris', 6, 1.0],
      ['Northside Builders', 'Commercial', 'Dave Kirk', 7, 0.0],
      ['Bayview Medical Centre', 'Commercial', 'Dr Anita Rao', 9, 0.65],
      ['Greenfield Schools', 'Government', 'Paul Ng', 8, 0.5],
      ['Harbour Retail Park', 'Commercial', 'Lena Ortiz', 9, 0.35],
      ['Lakeside Cafe', 'Commercial', 'Tom Bailey', 7, 0.12],
      ['Summit Dental', 'Commercial', 'Grace Lim', 10, 0.18],
      ['Riverside Apartments', 'Strata', 'Owen Pike', 8, 0.25],
      ['Oakwood Homes', 'Residential', 'Jess Moore', 9, 0.3],
      ['City Parks Department', 'Government', 'Ravi Patel', 8, 0.22]
    ];
    const customers = custDefs.map(([name, segment, contact, sat]) => ({
      id: id('c'), name, segment, contact, status: 'Active', satisfaction: sat,
      email: contact.split(' ')[0].toLowerCase() + '@example.com', phone: '07 3' + between(100, 999) + ' ' + between(1000, 9999), notes: ''
    }));
    const weight = custDefs.map((c) => c[4]);
    const pickCustomer = () => {
      const t = U.sum(weight); let r = R() * t;
      for (let i = 0; i < weight.length; i++) { r -= weight[i]; if (r <= 0) return customers[i]; }
      return customers[0];
    };
    const north = customers[1], lakeside = customers[5], coast = customers[0];

    // ---- Invoices over the last ~6 months
    const invoices = []; let invNo = 1040;
    for (let day = -180; day <= -1; day += between(1, 2)) {
      const c = pickCustomer();
      invoices.push({ id: id('i'), number: 'INV-' + (++invNo), customerId: c.id, issueDate: off(day), dueDate: off(day + 30), amount: between(35, 115) * 100, status: 'Sent' });
    }
    // Northside: steady orders until 54 days ago, then nothing
    [-150, -129, -108, -87, -75, -54].forEach((day) => invoices.push({ id: id('i'), number: 'INV-' + (++invNo), customerId: north.id, issueDate: off(day), dueDate: off(day + 30), amount: between(60, 110) * 100, status: 'Sent' }));
    invoices.sort((a, b) => a.issueDate.localeCompare(b.issueDate));
    invoices.forEach((inv, i) => { inv.number = 'INV-' + (1041 + i); });

    // Mark paid: anything due more than 3 days ago is paid (customers pay roughly on time), except chosen overdue ones
    const overdueIds = new Set();
    const pickOverdue = (cust, fromDay, toDay) => {
      const inv = invoices.find((x) => x.customerId === cust.id && U.until(x.issueDate) >= fromDay && U.until(x.issueDate) <= toDay && !overdueIds.has(x.id));
      if (inv) overdueIds.add(inv.id);
    };
    pickOverdue(north, -110, -92);
    pickOverdue(lakeside, -140, -95);
    pickOverdue(coast, -125, -95);
    pickOverdue(north, -60, -50);
    invoices.forEach((inv) => {
      const due = U.until(inv.dueDate);
      if (overdueIds.has(inv.id)) return;
      if (due < -3) { inv.status = 'Paid'; inv.paidDate = off(Math.min(-1, due + between(-5, 6))); }
      else if (due < 0 && R() < 0.5) { inv.status = 'Paid'; inv.paidDate = off(-1); }
    });
    invoices.push({ id: id('i'), number: 'INV-' + (1041 + invoices.length), customerId: customers[2].id, issueDate: off(0), dueDate: off(30), amount: 8600, status: 'Draft' });

    // ---- Bills: materials ~58% of revenue, plus overheads
    const bills = [];
    const suppliers = ['Electrical Wholesalers Co', 'Switchboard Supplies', 'Cable Direct', 'Lighting House'];
    invoices.filter((i) => i.status !== 'Draft').forEach((inv) => {
      {
        const day = Math.min(0, U.until(inv.issueDate) - between(0, 3));
        bills.push({ id: id('b'), supplier: pick(suppliers), category: 'Cost of sales', issueDate: off(day), dueDate: off(day + 30), amount: Math.round(inv.amount * (0.54 + R() * 0.08) / 10) * 10, status: 'Unpaid' });
      }
    });
    for (let m = -6; m <= 0; m++) {
      const d0 = U.daysBetween(U.today(), U.monthStart(m));
      bills.push({ id: id('b'), supplier: 'Lakeview Property Trust', category: 'Rent', issueDate: off(d0), dueDate: off(d0 + 7), amount: 4950, status: 'Unpaid' });
      bills.push({ id: id('b'), supplier: 'Fleet Fuel Card', category: 'Vehicles', issueDate: off(d0 + 2), dueDate: off(d0 + 16), amount: between(21, 27) * 100, status: 'Unpaid' });
      bills.push({ id: id('b'), supplier: 'Cloud software bundle', category: 'Software', issueDate: off(d0 + 1), dueDate: off(d0 + 8), amount: 890, status: 'Unpaid' });
      bills.push({ id: id('b'), supplier: 'Google Ads', category: 'Marketing', issueDate: off(d0 + 3), dueDate: off(d0 + 10), amount: between(14, 22) * 100, status: 'Unpaid' });
    }
    // Upcoming quarterly BAS (as a bill so it shows in the forecast)
    bills.push({ id: id('b'), supplier: 'Australian Taxation Office (BAS)', category: 'Tax', issueDate: off(-6), dueDate: off(51), amount: 38200, status: 'Unpaid' });
    bills.forEach((b) => {
      const due = U.until(b.dueDate);
      if (due < 0) { b.status = 'Paid'; b.paidDate = off(Math.min(-1, due + between(-2, 1))); }
    });

    // ---- Bank transactions: from paid invoices and bills, plus wages
    const transactions = [];
    invoices.filter((i) => i.status === 'Paid').forEach((i) => transactions.push({ id: id('t'), date: i.paidDate, type: 'Income', category: 'Sales', description: 'Payment ' + i.number, amount: i.amount, invoiceId: i.id }));
    bills.filter((b) => b.status === 'Paid').forEach((b) => transactions.push({ id: id('t'), date: b.paidDate, type: 'Expense', category: b.category, description: b.supplier, amount: b.amount, billId: b.id }));
    for (let day = -180; day < 0; day += 7) {
      transactions.push({ id: id('t'), date: off(day), type: 'Expense', category: 'Wages', description: 'Weekly payroll', amount: 9600 + between(-4, 4) * 100 });
    }
    for (let m = -5; m <= 0; m++) {
      const d0 = U.daysBetween(U.today(), U.monthStart(m)) + 14;
      if (d0 < 0) transactions.push({ id: id('t'), date: off(d0), type: 'Expense', category: 'Insurance', description: 'Insurance premiums (monthly)', amount: 1150 });
    }
    transactions.push({ id: id('t'), date: off(-40), type: 'Income', category: 'Other income', description: 'Scrap copper recycling', amount: 1840 });
    transactions.sort((a, b) => b.date.localeCompare(a.date));
    // Opening balance chosen so today's bank balance is about $184k
    const net = U.sum(transactions, (t) => (t.type === 'Income' ? 1 : -1) * t.amount);
    settings.openingBalance = 184320 - net;

    // ---- Sales pipeline
    const dealDefs = [
      ['Office fit-out, level 3', 'Lead', 42000, null, 'Website'], ['LED upgrade, carpark', 'Lead', 18500, null, 'Google Ads'],
      ['Solar + battery install', 'Lead', 26000, null, 'Facebook/Instagram'], ['Switchboard replacement', 'Lead', 9800, customers[7], 'Repeat customer'],
      ['New clinic wing', 'Qualified', 64000, customers[2], 'Repeat customer'], ['Retail tenancy upgrades', 'Qualified', 38000, customers[4], 'Repeat customer'],
      ['EV chargers, 12 bays', 'Qualified', 47000, null, 'Referral'], ['School hall lighting', 'Quoted', 52000, customers[3], 'Repeat customer'],
      ['Townhouse development', 'Quoted', 71000, customers[8], 'Referral'], ['Emergency lighting audit', 'Quoted', 12500, customers[0], 'Repeat customer'],
      ['Park lighting renewal', 'Negotiation', 58000, customers[9], 'Website'], ['Dental surgery rewire', 'Negotiation', 22000, customers[6], 'Repeat customer'],
      ['Cafe kitchen circuits', 'Won', 8400, customers[5], 'Repeat customer'], ['Warehouse high-bay lights', 'Won', 33500, null, 'Google Ads'],
      ['Data cabling, medical', 'Won', 15200, customers[2], 'Repeat customer'], ['Pool pump circuits', 'Lost', 6800, null, 'Google Ads'],
      ['Factory three-phase', 'Lost', 29000, null, 'Website']
    ];
    const deals = dealDefs.map(([name, stage, value, cust, source]) => ({ id: id('d'), name, stage, value, customerId: cust ? cust.id : '', source, expectedClose: off(between(-20, 75)), owner: pick(['Sam', 'Priya']) }));
    deals.forEach((d) => { if (d.stage === 'Won' || d.stage === 'Lost') d.expectedClose = off(between(-60, -3)); });

    const campaigns = [
      { id: id('m'), name: 'Google Ads: emergency electrician', channel: 'Google Ads', startDate: off(-120), endDate: '', spend: 7400, leads: 238, customersWon: 21 },
      { id: id('m'), name: 'Facebook: solar and batteries', channel: 'Facebook/Instagram', startDate: off(-75), endDate: off(-15), spend: 3200, leads: 64, customersWon: 3 },
      { id: id('m'), name: 'Strata managers newsletter', channel: 'Email', startDate: off(-60), endDate: off(-58), spend: 150, leads: 11, customersWon: 2 },
      { id: id('m'), name: 'Builder referral rewards', channel: 'Referral program', startDate: off(-180), endDate: '', spend: 2500, leads: 19, customersWon: 7 },
      { id: id('m'), name: 'Letterbox drop, new estate', channel: 'Print', startDate: off(-40), endDate: off(-35), spend: 1900, leads: 9, customersWon: 1 }
    ];

    const products = [
      ['Call-out and first hour', 'Service', 165, 72, 120], ['Additional labour hour', 'Service', 110, 64, 410],
      ['Switchboard upgrade', 'Service', 2450, 1530, 9], ['LED downlight supply and install', 'Product', 85, 38, 260],
      ['Smoke alarm compliance package', 'Service', 690, 410, 22], ['EV charger install', 'Service', 1950, 1290, 7],
      ['Test and tag (per item)', 'Service', 8.5, 3.2, 640], ['Emergency lighting service', 'Service', 480, 350, 14]
    ].map(([name, type, price, unitCost, unitsSoldMonth]) => ({ id: id('p'), name, type, price, unitCost, unitsSoldMonth }));

    // ---- Jobs
    const jobTitles = ['Switchboard upgrade', 'Lighting retrofit', 'Fault finding', 'Smoke alarm compliance', 'Power points install', 'Data cabling', 'EV charger install', 'Emergency lighting test', 'Kitchen circuits', 'Carpark lighting repair'];
    const jobs = [];
    for (let i = 0; i < 26; i++) {
      const due = between(-70, 21);
      const c = pickCustomer();
      const j = { id: id('j'), title: pick(jobTitles), customerId: c.id, dueDate: off(due), value: between(8, 140) * 100, rework: R() < 0.08 ? 'Yes' : 'No', status: 'Scheduled' };
      if (due < -2) { j.status = 'Done'; j.completedDate = off(due + (R() < 0.15 ? between(1, 6) : between(-3, 0))); }
      else if (due < 6) j.status = 'In progress';
      jobs.push(j);
    }
    jobs.push({ id: id('j'), title: 'Fault finding, cool room', customerId: lakeside.id, dueDate: off(-4), status: 'In progress', value: 1200, rework: 'No' });
    jobs.push({ id: id('j'), title: 'Common area lighting', customerId: coast.id, dueDate: off(-2), status: 'Scheduled', value: 3400, rework: 'No' });

    const inventory = [
      ['2.5mm twin and earth cable (100m)', 'CAB-25', 'Warehouse', 34, 12, 168, 'Cable Direct'],
      ['RCBO 20A', 'PRO-RCBO20', 'Warehouse', 9, 20, 38, 'Electrical Wholesalers Co'],
      ['LED downlight 10W', 'LGT-DL10', 'Warehouse', 220, 80, 14, 'Lighting House'],
      ['Double power point', 'ACC-GPO2', 'Van 1', 46, 30, 9, 'Electrical Wholesalers Co'],
      ['Smoke alarm 240V interconnect', 'SAF-SA240', 'Warehouse', 18, 24, 52, 'Electrical Wholesalers Co'],
      ['Switchboard enclosure 36 pole', 'SWB-36', 'Warehouse', 6, 3, 310, 'Switchboard Supplies'],
      ['Conduit 20mm (4m)', 'CON-20', 'Warehouse', 140, 50, 4, 'Cable Direct'],
      ['EV charger 7kW', 'EVC-7', 'Warehouse', 2, 2, 980, 'Electrical Wholesalers Co'],
      ['Cat6 cable (305m box)', 'DAT-C6', 'Van 2', 5, 2, 245, 'Cable Direct'],
      ['Emergency exit light', 'SAF-EXIT', 'Warehouse', 0, 6, 74, 'Lighting House']
    ].map(([name, sku, location, qty, reorderPoint, unitCost, supplier]) => ({ id: id('s'), name, sku, location, qty, reorderPoint, unitCost, supplier }));

    const projects = [
      { id: id('pr'), name: 'Bayview clinic wing electrical', owner: 'Priya', startDate: off(-35), dueDate: off(40), budget: 64000, spent: 29800, progress: 48, status: 'On track' },
      { id: id('pr'), name: 'Greenfield school hall upgrade', owner: 'Sam', startDate: off(-20), dueDate: off(25), budget: 41000, spent: 27100, progress: 45, status: 'At risk' },
      { id: id('pr'), name: 'Harbour Retail tenancy refits', owner: 'Jordan', startDate: off(5), dueDate: off(70), budget: 38000, spent: 0, progress: 0, status: 'Not started' },
      { id: id('pr'), name: 'New job management system rollout', owner: 'Sam', startDate: off(-60), dueDate: off(-5), budget: 6000, spent: 5200, progress: 85, status: 'On track' }
    ];

    const tasks = [
      { title: 'Call Northside Builders about upcoming work', area: 'Customers', owner: 'Sam', dueDate: off(1), priority: 'High' },
      { title: 'Get workers compensation renewal quote', area: 'Compliance', owner: 'Sam', dueDate: off(-1), priority: 'High' },
      { title: 'Order RCBOs and exit lights', area: 'Inventory', owner: 'Jordan', dueDate: off(2), priority: 'Medium' },
      { title: 'Turn on multi-factor sign-in for all email accounts', area: 'Risk', owner: 'Priya', dueDate: off(-3), priority: 'High' },
      { title: 'Prepare quote for park lighting renewal', area: 'Sales', owner: 'Sam', dueDate: off(5), priority: 'Medium' },
      { title: 'Review Google Ads keywords', area: 'Marketing', owner: 'Priya', dueDate: off(12), priority: 'Low' },
      { title: 'Book Van 2 service', area: 'Assets', owner: 'Jordan', dueDate: off(9), priority: 'Medium' },
      { title: 'Send November statements', area: 'Finance', owner: 'Bookkeeper', dueDate: off(-8), priority: 'Medium', status: 'Done' }
    ].map((t) => Object.assign({ id: id('k'), status: 'Open', notes: '' }, t));

    const assets = [
      { name: 'Van 1 (Toyota HiAce)', category: 'Vehicle', purchaseDate: off(-900), cost: 52000, monthlyCost: 820, assignedTo: 'Jordan', nextServiceDate: off(48), registrationDue: off(140) },
      { name: 'Van 2 (Ford Transit)', category: 'Vehicle', purchaseDate: off(-500), cost: 58500, monthlyCost: 860, assignedTo: 'Alex', nextServiceDate: off(11), registrationDue: off(33) },
      { name: 'Ute (Isuzu D-Max)', category: 'Vehicle', purchaseDate: off(-1300), cost: 44000, monthlyCost: 640, assignedTo: 'Sam', nextServiceDate: off(85), registrationDue: off(210) },
      { name: 'Thermal imaging camera', category: 'Equipment', purchaseDate: off(-400), cost: 4800, monthlyCost: 0, assignedTo: 'Workshop', nextServiceDate: off(160), warrantyEnd: off(330) },
      { name: 'Multifunction installation tester', category: 'Equipment', purchaseDate: off(-700), cost: 3900, monthlyCost: 0, assignedTo: 'Workshop', nextServiceDate: off(-5) },
      { name: 'Office laptops (3)', category: 'IT', purchaseDate: off(-420), cost: 6300, monthlyCost: 0, assignedTo: 'Office', warrantyEnd: off(310) },
      { name: 'Job management software', category: 'Software subscription', purchaseDate: off(-60), cost: 0, monthlyCost: 390, assignedTo: 'Office', nextServiceDate: off(305) },
      { name: 'Accounting software', category: 'Software subscription', purchaseDate: off(-1100), cost: 0, monthlyCost: 145, assignedTo: 'Office', nextServiceDate: off(26) }
    ].map((a) => Object.assign({ id: id('a') }, a));

    const staff = [
      { name: 'Sam Taylor', role: 'Owner, master electrician', employment: 'Full-time', startDate: off(-3200), annualCost: 0, reviewDue: '', certification: 'Electrical contractor licence', certExpiry: off(97), leaveDays: 22 },
      { name: 'Priya Shah', role: 'Office and operations manager', employment: 'Full-time', startDate: off(-1100), annualCost: 92000, reviewDue: off(18), certification: '', leaveDays: 11 },
      { name: 'Jordan Lee', role: 'Senior electrician', employment: 'Full-time', startDate: off(-1600), annualCost: 118000, reviewDue: off(-12), certification: 'Electrical licence', certExpiry: off(420), leaveDays: 19 },
      { name: 'Alex Murray', role: 'Electrician', employment: 'Full-time', startDate: off(-700), annualCost: 104000, reviewDue: off(64), certification: 'Electrical licence', certExpiry: off(260), leaveDays: 8 },
      { name: 'Ben Carter', role: 'Electrician', employment: 'Full-time', startDate: off(-380), annualCost: 99000, reviewDue: off(120), certification: 'Working at heights', certExpiry: off(21), leaveDays: 6 },
      { name: 'Mia Nguyen', role: '3rd-year apprentice', employment: 'Full-time', startDate: off(-820), annualCost: 52000, reviewDue: off(35), certification: 'First aid', certExpiry: off(-9), leaveDays: 4 },
      { name: 'Luke Evans', role: '1st-year apprentice', employment: 'Full-time', startDate: off(-150), annualCost: 38000, reviewDue: off(30), certification: 'White card', certExpiry: '', leaveDays: 3 },
      { name: 'Chris Doyle', role: 'Electrician', employment: 'Full-time', startDate: off(-900), annualCost: 98000, status: 'Left', leftDate: off(-95), leaveDays: 0 }
    ].map((s) => Object.assign({ id: id('h'), status: 'Active' }, s));

    const compliance = [
      { item: 'Test and tag, tools and leads', type: 'Safety', dueDate: off(-5), owner: 'Jordan', recurrence: 'Quarterly' },
      { item: 'Workers compensation insurance renewal', type: 'Insurance', dueDate: off(14), owner: 'Sam', recurrence: 'Yearly' },
      { item: 'Van 2 registration', type: 'Vehicle', dueDate: off(33), owner: 'Priya', recurrence: 'Yearly' },
      { item: 'Superannuation guarantee payment', type: 'Tax', dueDate: off(52), owner: 'Bookkeeper', recurrence: 'Quarterly' },
      { item: 'BAS lodgement and payment', type: 'Tax', dueDate: off(51), owner: 'Bookkeeper', recurrence: 'Quarterly' },
      { item: 'Electrical contractor licence renewal', type: 'Licence', dueDate: off(97), owner: 'Sam', recurrence: 'Yearly' },
      { item: 'Public liability insurance ($20m)', type: 'Insurance', dueDate: off(205), owner: 'Sam', recurrence: 'Yearly' },
      { item: 'Privacy policy review', type: 'Privacy', dueDate: off(120), owner: 'Priya', recurrence: 'Yearly' },
      { item: 'Single Touch Payroll finalisation', type: 'Tax', dueDate: off(205), owner: 'Bookkeeper', recurrence: 'Yearly' },
      { item: 'PAYG withholding (monthly)', type: 'Tax', dueDate: off(-30), owner: 'Bookkeeper', recurrence: 'None', status: 'Done' }
    ].map((c) => Object.assign({ id: id('x'), status: 'Open', notes: '' }, c));

    const L = ['1 – Rare', '2 – Unlikely', '3 – Possible', '4 – Likely', '5 – Almost certain'];
    const I = ['1 – Minor', '2 – Moderate', '3 – Significant', '4 – Major', '5 – Severe'];
    const risks = [
      { title: 'Owner is the only person who prices jobs', likelihood: L[3], impact: I[3], owner: 'Sam', control: 'Train Jordan on quoting by March', reviewDate: off(60) },
      { title: 'Email accounts without multi-factor sign-in', likelihood: L[2], impact: I[4], owner: 'Priya', control: '', reviewDate: off(14) },
      { title: 'Cash squeeze when BAS is due', likelihood: L[2], impact: I[2], owner: 'Sam', control: 'Chase debtors over 60 days; stagger supplier runs', reviewDate: off(30) },
      { title: 'Single supplier for switchboards', likelihood: L[1], impact: I[2], owner: 'Jordan', control: 'Qualify a second supplier', reviewDate: off(90) },
      { title: 'Losing a top-3 customer', likelihood: L[2], impact: I[3], owner: 'Sam', control: 'Quarterly check-ins with key accounts', reviewDate: off(45) }
    ].map((r) => Object.assign({ id: id('r') }, r));

    const goals = [
      { title: 'Grow monthly revenue to $180k', period: 'Next 6 months', owner: 'Sam', dueDate: off(170), progress: 55, status: 'On track' },
      { title: 'Win 3 new strata or body corporate clients', period: 'This quarter', owner: 'Sam', dueDate: off(80), progress: 33, status: 'At risk' },
      { title: 'Document the 10 core job procedures', period: 'This quarter', owner: 'Priya', dueDate: off(70), progress: 60, status: 'On track' },
      { title: 'Cut debtor days to 30', period: 'This quarter', owner: 'Priya', dueDate: off(85), progress: 25, status: 'Off track' },
      { title: 'Hire a fourth electrician', period: 'Next 6 months', owner: 'Sam', dueDate: off(150), progress: 10, status: 'On track' }
    ].map((g) => Object.assign({ id: id('g') }, g));

    const documents = [
      ['Switchboard upgrade procedure', 'SOP', 'Jordan', -80], ['Safe work method statement', 'SOP', 'Jordan', -200],
      ['New job intake checklist', 'SOP', 'Priya', -30], ['Subcontractor agreement', 'Contract', 'Sam', -420],
      ['Coastline Strata service agreement', 'Contract', 'Sam', -150], ['Work health and safety policy', 'Policy', 'Sam', -390],
      ['Quote template', 'Template', 'Priya', -60], ['Employee onboarding pack', 'Template', 'Priya', -110]
    ].map(([title, category, owner, d]) => ({ id: id('f'), title, category, owner, link: '', updated: off(d) }));

    return {
      version: 1, createdAt: new Date().toISOString(), settings,
      invoices, bills, transactions, customers, deals, campaigns, products, jobs, inventory, projects,
      tasks, assets, staff, compliance, risks, goals, documents,
      meta: { alerts: {}, sample: true }
    };
  }

  function empty(base) {
    const s = base || build().settings;
    const d = { version: 1, createdAt: new Date().toISOString(), meta: { alerts: {}, sample: false } };
    COLLECTIONS.forEach((k) => { d[k] = []; });
    d.settings = Object.assign({}, s, { businessName: 'My business', ownerName: '', industry: '', openingBalance: 0, cashBuffer: 0, monthlyRevenueTarget: 0, weeklyFixedCosts: 0, expectedWeeklyReceipts: 0, expectedWeeklySupplierCosts: 0 });
    return d;
  }

  (typeof window !== 'undefined' ? window : globalThis).SEED = { build, empty };
})();
