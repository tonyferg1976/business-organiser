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
      autoLockMinutes: 30,
      weights: Object.assign({}, defaults().settings.weights)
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

    // ---- Products and services
    const P = (name, type, price, unitCost, unitsSoldMonth, extra) => Object.assign({ id: id('p'), name, type, price, unitCost, unitsSoldMonth, online: 'No', category: '', priceLabel: '', compareAtPrice: 0, stockQty: '', stripeLink: '', summary: '', description: '', image: '', seoTitle: '', seoDescription: '' }, extra || {});
    const products = [
      P('Call-out and first hour', 'Booking or quote', 165, 72, 120, { online: 'Yes', category: 'Electrical services', priceLabel: 'from $165', summary: 'A licensed electrician at your door, usually within 24 hours.', description: 'Book a call-out for faults, repairs, new power points or anything electrical. The first hour of labour is included; we quote any extra work before we start.' }),
      P('Additional labour hour', 'Service', 110, 64, 410),
      P('Switchboard upgrade', 'Booking or quote', 2450, 1530, 9, { online: 'Yes', category: 'Electrical services', priceLabel: 'from $2,450', summary: 'Replace an old fuse box with a modern, safe switchboard.', description: 'Includes safety switches (RCBOs) on every circuit, labelling and a certificate of compliance. Send a photo of your current board for a fixed quote.' }),
      P('LED downlight supply and install', 'Service', 85, 38, 260, { online: 'Yes', category: 'Lighting', priceLabel: 'per light, installed', summary: 'Energy-efficient 10W LED downlights, supplied and fitted.', description: 'Dimmable, warm or cool white, with a 5-year warranty. Minimum of 4 lights per visit.' }),
      P('Smoke alarm compliance package', 'Service', 690, 410, 22, { online: 'Yes', category: 'Safety', summary: 'Interconnected 240V smoke alarms to meet Queensland rules.', description: 'Supply and install of up to 4 interconnected photoelectric smoke alarms, testing and a compliance certificate for landlords and sellers.' }),
      P('EV charger install', 'Booking or quote', 1950, 1290, 7, { online: 'Yes', category: 'EV and solar', priceLabel: 'from $1,950', summary: 'Fast home charging for your electric car.', description: '7kW wall charger, supplied and installed, including a load check of your switchboard. Final price depends on cable run.' }),
      P('Test and tag (per item)', 'Service', 8.5, 3.2, 640),
      P('Emergency lighting service', 'Service', 480, 350, 14),
      P('LED downlight kit, 10 pack', 'Physical product', 149, 72, 0, { online: 'Yes', category: 'Shop', compareAtPrice: 179, stockQty: 38, summary: 'Ten dimmable 10W LED downlights for DIY-ready fittings.', description: '90mm cut-out, tri-colour switchable, 5-year warranty. Installation must be done by a licensed electrician.' }),
      P('Smart Wi-Fi light switch', 'Physical product', 89, 41, 0, { online: 'Yes', category: 'Shop', stockQty: 4, summary: 'Control lights from your phone or voice assistant.', description: 'Works with Google Home and Alexa. Fits a standard Australian wall plate. Licensed installation required.' }),
      P('USB-C power point', 'Physical product', 59, 24, 0, { online: 'Yes', category: 'Shop', stockQty: 0, summary: 'Double power point with fast-charging USB-C and USB-A.', description: '30W USB-C fast charging. White finish. Licensed installation required.' }),
      P('Home electrical safety checklist (PDF)', 'Digital product', 19, 0, 0, { online: 'Yes', category: 'Guides', summary: 'A 12-page guide to spotting electrical hazards at home.', description: 'Instant download. Covers switchboards, safety switches, smoke alarms, extension leads and when to call an electrician.', deliveryInfo: 'Set the Stripe Payment Link confirmation page to the download link.' }),
      P('Gift voucher, $100', 'Digital product', 100, 0, 0, { online: 'Yes', category: 'Gift vouchers', summary: 'A gift for any job or product. Valid for 3 years.', description: 'Emailed instantly after payment with a unique code.' })
    ];
    const prodBy = (name) => products.find((x) => x.name === name);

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
    // ---- Online orders (paid ones add bank transactions)
    const people = ['Hannah Wells', 'Marcus Chen', 'Priya Kapoor', 'Tom Russo', 'Ella Brooks', 'Noah Fraser', 'Aisha Rahman', 'Jack Doyle', 'Grace Turner', 'Leo Martin', 'Chloe Adams', 'Sam Okafor', 'Ruby Nguyen', 'Oliver Grant', 'Mia Fischer', 'Ethan Clarke'];
    const sellable = [['LED downlight kit, 10 pack', 6], ['Smart Wi-Fi light switch', 4], ['USB-C power point', 3], ['Home electrical safety checklist (PDF)', 5], ['Gift voucher, $100', 2], ['Smoke alarm compliance package', 2], ['LED downlight supply and install', 2]];
    const pickSellable = () => { const t = U.sum(sellable, (x) => x[1]); let r = R() * t; for (const x of sellable) { r -= x[1]; if (r <= 0) return prodBy(x[0]); } return prodBy(sellable[0][0]); };
    const orders = []; let ordNo = 1000;
    for (let day = -75; day <= 0; day += between(1, 4)) {
      const p = pickSellable(), who = pick(people);
      const qty = p.type === 'Physical product' ? between(1, 3) : p.name.startsWith('LED downlight supply') ? between(4, 12) : 1;
      const code = R() < 0.18 ? (day > -20 ? 'SUMMER10' : 'WELCOME15') : '';
      let total = p.price * qty; if (code === 'SUMMER10') total = Math.round(total * 0.9 * 100) / 100; if (code === 'WELCOME15') total = Math.max(0, total - 15);
      const fulfilment = p.type === 'Physical product' ? (R() < 0.8 ? 'Ship' : 'Pick up') : p.type === 'Digital product' ? 'Digital delivery' : 'Book service';
      const o = { id: id('o'), number: 'ORD-' + (++ordNo), date: off(day), customerName: who, email: who.split(' ')[0].toLowerCase() + '.' + who.split(' ')[1][0].toLowerCase() + '@example.com', phone: '', channel: 'Online store', productId: p.id, qty, total, discountCode: code, fulfilment, externalId: 'pi_sample' + ordNo, notes: '' };
      if (fulfilment === 'Ship') o.address = between(2, 140) + ' ' + pick(['Ocean St', 'Kingfisher Rd', 'Banksia Ave', 'Station Rd', 'Hill Pde']) + ', ' + pick(['Wynnum', 'Manly', 'Carina', 'Coorparoo', 'Bulimba']) + ' QLD';
      if (day > -3) o.status = fulfilment === 'Digital delivery' ? 'Fulfilled' : 'Paid';
      else o.status = 'Fulfilled';
      if (o.status === 'Fulfilled') { o.fulfilledDate = off(Math.min(0, day + (fulfilment === 'Digital delivery' ? 0 : between(1, 3)))); if (fulfilment === 'Ship') o.tracking = 'AP' + between(100000000, 999999999); }
      if (p.type === 'Physical product') o.stockApplied = qty;
      orders.push(o);
    }
    orders[3].status = 'Refunded'; orders[3].notes = 'Customer bought the wrong size.'; delete orders[3].stockApplied;
    orders.push({ id: id('o'), number: 'ORD-' + (++ordNo), date: off(0), customerName: 'Daniel Ward', email: 'daniel.w@example.com', channel: 'Phone', productId: prodBy('Smoke alarm compliance package').id, qty: 1, total: 690, status: 'New', fulfilment: 'Book service', discountCode: '', notes: 'Sent a payment link by text; waiting for payment.' });
    orders.filter((o) => o.status === 'Paid' || o.status === 'Fulfilled').forEach((o) => transactions.push({ id: id('t'), date: o.date, type: 'Income', category: 'Sales', description: 'Online order ' + o.number, amount: o.total, orderId: o.id }));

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

    const enquiries = [
      { date: off(0), name: 'Karen Liu', email: 'karen.l@example.com', phone: '0412 555 019', type: 'Quote', productId: prodBy('Switchboard upgrade').id, preferredDate: off(9), message: 'Old ceramic fuses, 1970s house. Can send photos.', status: 'New', value: 2600 },
      { date: off(-1), name: 'Ben Hughes', email: 'ben.h@example.com', phone: '0423 555 871', type: 'Booking', productId: prodBy('Call-out and first hour').id, preferredDate: off(2), message: 'Power points in the kitchen stopped working.', status: 'New', value: 300 },
      { date: off(-3), name: 'Strata manager, Bay Towers', email: 'manager@example.com', phone: '', type: 'Quote', productId: prodBy('LED downlight supply and install').id, preferredDate: '', message: 'Common area lighting upgrade, about 60 lights.', status: 'New', value: 5100 },
      { date: off(-5), name: 'Olivia Park', email: 'olivia.p@example.com', phone: '0433 555 210', type: 'Quote', productId: prodBy('EV charger install').id, preferredDate: off(14), message: 'Garage is 12m from the switchboard.', status: 'Quoted', value: 2300 },
      { date: off(-8), name: 'Raj Singh', email: 'raj.s@example.com', phone: '', type: 'Booking', productId: prodBy('Call-out and first hour').id, preferredDate: off(-4), message: 'Ceiling fan install.', status: 'Won', value: 330 },
      { date: off(-10), name: 'Fiona Blake', email: 'fiona.b@example.com', phone: '', type: 'Question', productId: prodBy('Smart Wi-Fi light switch').id, preferredDate: '', message: 'Does this work with two-way switching?', status: 'Contacted', value: 0 },
      { date: off(-12), name: 'Coastal Cafe Co', email: 'hello@example.com', phone: '', type: 'Quote', productId: prodBy('Switchboard upgrade').id, preferredDate: '', message: 'Need three-phase for a new oven.', status: 'Lost', value: 4200 },
      { date: off(-15), name: 'James Porter', email: 'james.p@example.com', phone: '', type: 'Booking', productId: prodBy('Smoke alarm compliance package').id, preferredDate: off(-9), message: 'Rental property, tenants home after 3pm.', status: 'Booked', value: 690 }
    ].map((x) => Object.assign({ id: id('q') }, x));

    const discounts = [
      { code: 'SUMMER10', description: 'Summer sale on the online shop', kind: 'Percent', value: 10, startDate: off(-20), endDate: off(5), limit: 0, showOnSite: 'Yes' },
      { code: 'WELCOME15', description: '$15 off a first online order', kind: 'Amount', value: 15, startDate: off(-120), endDate: off(240), limit: 0, showOnSite: 'No' },
      { code: 'SPRING20', description: 'Spring promotion', kind: 'Percent', value: 20, startDate: off(-80), endDate: off(-50), limit: 50, showOnSite: 'No' }
    ].map((x) => Object.assign({ id: id('z') }, x));

    const pages = [
      { title: 'About us', slug: 'about', menu: 'Yes', published: 'Yes', order: 1, seoDescription: 'Family-owned licensed electricians serving Brisbane bayside since 2013.', body: 'We are a family-owned team of licensed electricians serving Brisbane\'s bayside suburbs since 2013.\n\nEvery job is done by our own qualified staff, never subcontracted, and backed by a workmanship guarantee.\n\n## Why customers choose us\n- Upfront, fixed quotes before we start\n- On time, or we call ahead\n- Clean, tidy and fully insured\n- Certificates of compliance on every job' },
      { title: 'Shipping and returns', slug: 'shipping', menu: 'Yes', published: 'Yes', order: 2, seoDescription: 'Delivery times, costs and our 30-day returns policy.', body: 'Orders placed before 2pm on weekdays are sent the same day by Australia Post.\n\n## Delivery\n- Standard delivery: 2 to 5 business days, $9.95\n- Free delivery on orders over $150\n- Free pick-up from our Wynnum workshop\n\n## Returns\nUnopened items can be returned within 30 days for a full refund. Contact us first so we can send a return label.' },
      { title: 'Questions and answers', slug: 'faq', menu: 'Yes', published: 'Yes', order: 3, seoDescription: 'Answers to common questions about bookings, quotes and products.', body: '## Can I install the products myself?\nNo. In Australia, fixed wiring must be installed by a licensed electrician. We can install anything we sell.\n\n## How quickly can you come out?\nMost call-outs are booked within 24 hours. Emergencies are prioritised.\n\n## Do you give fixed quotes?\nYes. For bigger jobs we quote a fixed price before work starts.' },
      { title: 'Terms and conditions', slug: 'terms', menu: 'No', published: 'Yes', order: 8, seoDescription: '', body: 'These terms apply to purchases from our online store. Prices include GST. Our goods come with guarantees that cannot be excluded under the Australian Consumer Law.' },
      { title: 'Privacy policy', slug: 'privacy', menu: 'No', published: 'Yes', order: 9, seoDescription: '', body: 'We collect your name, contact details and address only to process orders and bookings. Payments are handled by Stripe; we never see or store your card details. We do not sell your information.' }
    ].map((x) => Object.assign({ id: id('w') }, x));

    const posts = [
      [-40, 'Facebook', 'Before and after: 1970s switchboard upgrade in Manly', 'Posted', 'Switchboard upgrade', 2140, 63],
      [-33, 'Instagram', 'Reel: how to test your safety switch in 30 seconds', 'Posted', '', 5820, 41],
      [-27, 'Google Business', 'Summer hours and emergency call-out number', 'Posted', 'Call-out and first hour', 910, 38],
      [-21, 'Email newsletter', 'Summer sale: 10% off the online shop with SUMMER10', 'Posted', 'LED downlight kit, 10 pack', 1460, 122],
      [-17, 'Instagram', 'Customer story: EV charger for a new Tesla owner', 'Posted', 'EV charger install', 3310, 27],
      [-12, 'Facebook', 'Smoke alarm rules for Queensland landlords explained', 'Posted', 'Smoke alarm compliance package', 2680, 95],
      [-6, 'LinkedIn', 'We are hiring a fourth licensed electrician', 'Posted', '', 1190, 44],
      [-2, 'Instagram', 'Smart switch demo with Google Home', 'Scheduled', 'Smart Wi-Fi light switch', 0, 0],
      [1, 'Facebook', 'Christmas lights safety tips', 'Scheduled', 'Home electrical safety checklist (PDF)', 0, 0],
      [4, 'Google Business', 'Holiday closing dates', 'Scheduled', '', 0, 0],
      [8, 'Email newsletter', 'Gift vouchers for Christmas', 'Drafted', 'Gift voucher, $100', 0, 0],
      [15, 'Blog', 'Is your switchboard ready for solar and an EV?', 'Idea', 'Switchboard upgrade', 0, 0],
      [22, 'Instagram', 'Meet the team: apprentice spotlight', 'Idea', '', 0, 0]
    ].map(([d, channel, title, status, prod, reach, clicks]) => ({ id: id('v'), date: off(d), channel, title, status, productId: prod ? prodBy(prod).id : '', link: '', reach, clicks }));

    const reviews = [
      [-3, 'Google', 'Hannah W.', 5, 'Fast, tidy and explained everything. Switchboard looks great.', '', 'No'],
      [-6, 'Google', 'Marcus C.', 2, 'Electrician arrived two hours late without a call.', '', 'No'],
      [-9, 'Facebook', 'Aisha R.', 5, 'The smart switches are brilliant and install was quick.', '', 'No'],
      [-14, 'Google', 'Tom R.', 5, 'Fixed a fault two other electricians could not find.', 'Thanks Tom, glad we tracked it down!', 'Yes'],
      [-21, 'Website', 'Ella B.', 4, 'Good value LED kit, quick delivery.', 'Thanks Ella!', 'No'],
      [-30, 'Google', 'Noah F.', 5, 'Professional from quote to finish. Highly recommend.', 'Thank you Noah, it was a pleasure.', 'Yes'],
      [-44, 'Google', 'Grace T.', 5, 'Smoke alarms done in an hour, certificate emailed the same day.', 'Thanks Grace!', 'Yes'],
      [-58, 'Facebook', 'Leo M.', 3, 'Good work but the quote took a week to arrive.', 'Fair feedback Leo, we have sped up our quoting.', 'No'],
      [-70, 'Google', 'Chloe A.', 5, 'EV charger installed neatly, great advice on the best spot.', 'Thanks Chloe, enjoy the car!', 'Yes'],
      [-85, 'Google', 'Ruby N.', 5, 'Friendly, on time and tidy.', 'Thank you Ruby!', 'No'],
      [-100, 'Google', 'Oliver G.', 4, 'Solid job, a bit pricier than expected.', 'Thanks Oliver.', 'No'],
      [-130, 'Website', 'Mia F.', 5, 'The safety checklist was really useful.', 'Glad it helped, Mia!', 'No'],
      [-160, 'Google', 'Ethan C.', 5, 'Best electricians in the bayside, no question.', 'Cheers Ethan!', 'No']
    ].map(([d, platform, customer, rating, text, response, showOnSite]) => ({ id: id('u'), date: off(d), platform, customer, rating: String(rating), text, response, showOnSite }));

    const site = defaults().site;

    return {
      version: 2, createdAt: new Date().toISOString(), settings, site, orders, enquiries, discounts, pages, posts, reviews,
      invoices, bills, transactions, customers, deals, campaigns, products, jobs, inventory, projects,
      tasks, assets, staff, compliance, risks, goals, documents,
      meta: { alerts: {}, sample: true }
    };
  }

  /** Default settings and website details (used for new data and to fill gaps in older saved data). */
  function defaults() {
    return {
      settings: { businessName: 'My business', ownerName: '', industry: '', openingBalance: 0, cashBuffer: 0, monthlyRevenueTarget: 0, grossMarginTarget: 40, weeklyFixedCosts: 0, expectedWeeklyReceipts: 0, expectedWeeklySupplierCosts: 0, autoLockMinutes: 30,
        weights: { cash: 20, profit: 15, growth: 15, customers: 10, operations: 10, people: 10, compliance: 10, strategy: 10, online: 10 } },
      site: {
        storeName: 'Ridgeline Electrical', tagline: 'Licensed electricians and electrical supplies, Brisbane bayside',
        heroTitle: 'Safe, tidy electrical work, booked in minutes', heroText: 'Book a licensed electrician, get a fixed quote or shop energy-saving products online.',
        brandColor: '#0F766E', accentColor: '#F59E0B',
        email: 'hello@example.com', phone: '07 3555 0199', address: '12 Example St, Wynnum QLD 4178', hours: 'Mon to Fri 7am–5pm · Sat 8am–12pm', serviceArea: 'Brisbane bayside and eastern suburbs',
        abn: '', licence: 'Electrical contractor licence 00000',
        facebook: '', instagram: '', linkedin: '', google: '',
        announcement: 'Free delivery on online orders over $150', shippingNote: 'Ships in 1–2 business days from Wynnum, QLD.',
        metaDescription: 'Licensed Brisbane bayside electricians: switchboard upgrades, EV chargers, smoke alarms and LED lighting. Book online or shop energy-saving products.',
        siteUrl: '', enquiryEndpoint: ''
      }
    };
  }

  function empty(base) {
    const s = base || defaults().settings;
    const d = { version: 2, createdAt: new Date().toISOString(), meta: { alerts: {}, sample: false } };
    COLLECTIONS.forEach((k) => { d[k] = []; });
    d.site = Object.assign({}, defaults().site, { storeName: '', tagline: '', heroTitle: '', heroText: '', email: '', phone: '', address: '', hours: '', serviceArea: '', licence: '', announcement: '', shippingNote: '', metaDescription: '' });
    d.settings = Object.assign({}, s, { businessName: 'My business', ownerName: '', industry: '', openingBalance: 0, cashBuffer: 0, monthlyRevenueTarget: 0, weeklyFixedCosts: 0, expectedWeeklyReceipts: 0, expectedWeeklySupplierCosts: 0 });
    return d;
  }

  (typeof window !== 'undefined' ? window : globalThis).SEED = { build, empty, defaults };
})();
