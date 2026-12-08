/* Record types, their fields and how they show in tables. Global: SCHEMA, MODULES. */
(function () {
  const pill = (cls, text) => '<span class="pill ' + cls + '">' + U.esc(text) + '</span>';
  const refName = (d, coll, id) => { const r = (d[coll] || []).find((x) => x.id === id); return r ? r.name : ''; };

  const KINDS = ['Physical product', 'Service', 'Booking or quote', 'Digital product'];
  const LIKELIHOOD = ['1 – Rare', '2 – Unlikely', '3 – Possible', '4 – Likely', '5 – Almost certain'];
  const IMPACT = ['1 – Minor', '2 – Moderate', '3 – Significant', '4 – Major', '5 – Severe'];

  /** Status helpers shared by tables, metrics and alerts. */
  const STATUS = {
    invoice(r) {
      if (r.status === 'Paid') return { cls: 'good', text: 'Paid' };
      if (r.status === 'Draft') return { cls: 'muted', text: 'Draft' };
      const u = U.until(r.dueDate);
      if (u != null && u < 0) return { cls: -u > 60 ? 'crit' : 'warn', text: 'Overdue ' + -u + 'd' };
      return { cls: 'info', text: 'Sent' };
    },
    bill(r) {
      if (r.status === 'Paid') return { cls: 'good', text: 'Paid' };
      const u = U.until(r.dueDate);
      if (u != null && u < 0) return { cls: 'crit', text: 'Overdue' };
      if (u != null && u <= 7) return { cls: 'warn', text: 'Due in ' + u + 'd' };
      return { cls: 'info', text: 'Unpaid' };
    },
    compliance(r) {
      if (r.status === 'Done') return { cls: 'good', text: 'Done' };
      const u = U.until(r.dueDate);
      if (u == null) return { cls: 'muted', text: 'No date' };
      if (u < 0) return { cls: 'crit', text: 'Overdue' };
      if (u <= 30) return { cls: 'warn', text: 'Due in ' + u + 'd' };
      return { cls: 'info', text: 'Upcoming' };
    },
    task(r) {
      if (r.status === 'Done') return { cls: 'good', text: 'Done' };
      const u = U.until(r.dueDate);
      if (u != null && u < 0) return { cls: 'crit', text: 'Overdue' };
      if (u != null && u <= 2) return { cls: 'warn', text: u === 0 ? 'Today' : 'Due in ' + u + 'd' };
      return { cls: 'info', text: 'Open' };
    },
    job(r) {
      if (r.status === 'Done') {
        const late = r.completedDate && r.dueDate && r.completedDate > r.dueDate;
        return late ? { cls: 'warn', text: 'Done late' } : { cls: 'good', text: 'Done' };
      }
      const u = U.until(r.dueDate);
      if (u != null && u < 0) return { cls: 'crit', text: 'Overdue' };
      return { cls: r.status === 'In progress' ? 'info' : 'muted', text: r.status };
    },
    stock(r) {
      const q = Number(r.qty) || 0, rp = Number(r.reorderPoint) || 0;
      if (q <= 0) return { cls: 'crit', text: 'Out of stock' };
      if (q <= rp) return { cls: 'warn', text: 'Reorder' };
      return { cls: 'good', text: 'OK' };
    },
    risk(r) {
      const s = (parseInt(r.likelihood, 10) || 0) * (parseInt(r.impact, 10) || 0);
      if (s >= 15) return { cls: 'crit', text: 'High · ' + s };
      if (s >= 8) return { cls: 'warn', text: 'Medium · ' + s };
      return { cls: 'good', text: 'Low · ' + s };
    },
    goal(r) {
      const map = { 'On track': 'good', 'At risk': 'warn', 'Off track': 'crit', 'Done': 'muted' };
      return { cls: map[r.status] || 'info', text: r.status || 'On track' };
    },
    project(r) {
      const map = { 'On track': 'good', 'At risk': 'warn', 'Not started': 'muted', 'Done': 'good' };
      let s = { cls: map[r.status] || 'info', text: r.status || '' };
      if (r.status !== 'Done' && U.until(r.dueDate) < 0) s = { cls: 'crit', text: 'Overdue' };
      return s;
    },
    order(r) {
      if (r.status === 'Fulfilled') return { cls: 'good', text: 'Fulfilled' };
      if (r.status === 'Refunded' || r.status === 'Cancelled') return { cls: 'muted', text: r.status };
      if (r.status === 'New') return { cls: 'info', text: 'Awaiting payment' };
      const age = -U.until(r.date);
      return { cls: age > 2 ? 'crit' : 'warn', text: 'To fulfil' + (age > 0 ? ' · ' + age + 'd' : '') };
    },
    enquiry(r) {
      if (['Won', 'Booked'].includes(r.status)) return { cls: 'good', text: r.status };
      if (r.status === 'Lost') return { cls: 'muted', text: 'Lost' };
      if (r.status === 'New') { const age = -U.until(r.date); return { cls: age > 1 ? 'crit' : 'warn', text: 'New' + (age > 0 ? ' · ' + age + 'd' : '') }; }
      return { cls: 'info', text: r.status };
    },
    review(r) {
      if (String(r.response || '').trim()) return { cls: 'good', text: 'Replied' };
      return { cls: Number(r.rating) <= 3 ? 'crit' : 'warn', text: 'Needs reply' };
    },
    discount(r) {
      if (r.endDate && U.until(r.endDate) < 0) return { cls: 'muted', text: 'Expired' };
      if (r.startDate && U.until(r.startDate) > 0) return { cls: 'info', text: 'Scheduled' };
      if (Number(r.limit) && Number(r.uses) >= Number(r.limit)) return { cls: 'muted', text: 'Used up' };
      if (r.endDate && U.until(r.endDate) <= 7) return { cls: 'warn', text: 'Ends in ' + U.until(r.endDate) + 'd' };
      return { cls: 'good', text: 'Active' };
    },
    post(r) {
      if (r.status === 'Posted') return { cls: 'good', text: 'Posted' };
      const u = U.until(r.date);
      if (u != null && u < 0) return { cls: 'crit', text: 'Missed' };
      if (r.status === 'Scheduled') return { cls: 'info', text: u === 0 ? 'Today' : 'Scheduled' };
      return { cls: 'muted', text: r.status || 'Idea' };
    },
    product(r) {
      if (r.online !== 'Yes') return { cls: 'muted', text: 'Not online' };
      if (r.type === 'Physical product' && (Number(r.stockQty) || 0) <= 0) return { cls: 'crit', text: 'Online · out of stock' };
      if (r.type !== 'Booking or quote' && !/^https:\/\//i.test(r.stripeLink || '')) return { cls: 'warn', text: 'Online · no payment link' };
      return { cls: 'good', text: 'Online' };
    },
    date(s, warnDays) {
      const u = U.until(s);
      if (u == null) return '';
      const label = U.fmtDate(s);
      if (u < 0) return '<span class="t-crit">' + label + '</span>';
      if (u <= (warnDays || 30)) return '<span class="t-warn">' + label + '</span>';
      return label;
    }
  };
  const sp = (o) => pill(o.cls, o.text);

  const SCHEMA = {
    invoices: {
      label: 'Invoices', singular: 'invoice', sort: (a, b) => (b.issueDate || '').localeCompare(a.issueDate || ''),
      fields: [
        { key: 'number', label: 'Invoice number', type: 'text', required: true },
        { key: 'customerId', label: 'Customer', type: 'ref', ref: 'customers', required: true },
        { key: 'issueDate', label: 'Issue date', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'dueDate', label: 'Due date', type: 'date', required: true, def: () => U.offset(30) },
        { key: 'amount', label: 'Amount (inc. GST)', type: 'money', required: true },
        { key: 'status', label: 'Status', type: 'select', options: ['Draft', 'Sent', 'Paid'], def: 'Sent' },
        { key: 'paidDate', label: 'Date paid', type: 'date', showIf: (r) => r.status === 'Paid' }
      ],
      columns: [
        'number',
        { label: 'Customer', text: (r, d) => refName(d, 'customers', r.customerId) },
        { key: 'issueDate' }, { key: 'dueDate' }, { key: 'amount', num: true },
        { label: 'Status', html: (r) => sp(STATUS.invoice(r)), text: (r) => STATUS.invoice(r).text }
      ]
    },
    bills: {
      label: 'Bills', singular: 'bill', sort: (a, b) => (a.status === b.status ? (a.dueDate || '').localeCompare(b.dueDate || '') : a.status === 'Paid' ? 1 : -1),
      fields: [
        { key: 'supplier', label: 'Supplier', type: 'text', required: true },
        { key: 'category', label: 'Category', type: 'select', options: ['Cost of sales', 'Rent', 'Vehicles', 'Marketing', 'Software', 'Insurance', 'Tax', 'Other expense'], def: 'Cost of sales' },
        { key: 'issueDate', label: 'Bill date', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'dueDate', label: 'Due date', type: 'date', required: true, def: () => U.offset(14) },
        { key: 'amount', label: 'Amount (inc. GST)', type: 'money', required: true },
        { key: 'status', label: 'Status', type: 'select', options: ['Unpaid', 'Paid'], def: 'Unpaid' },
        { key: 'paidDate', label: 'Date paid', type: 'date', showIf: (r) => r.status === 'Paid' }
      ],
      columns: ['supplier', 'category', { key: 'dueDate' }, { key: 'amount', num: true },
        { label: 'Status', html: (r) => sp(STATUS.bill(r)), text: (r) => STATUS.bill(r).text }]
    },
    transactions: {
      label: 'Bank transactions', singular: 'transaction', sort: (a, b) => (b.date || '').localeCompare(a.date || ''),
      fields: [
        { key: 'date', label: 'Date', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'type', label: 'Money in or out', type: 'select', options: ['Income', 'Expense'], def: 'Expense' },
        { key: 'category', label: 'Category', type: 'select', options: ['Sales', 'Other income', 'Cost of sales', 'Wages', 'Rent', 'Vehicles', 'Marketing', 'Software', 'Insurance', 'Tax', 'Other expense'], def: 'Wages' },
        { key: 'description', label: 'Description', type: 'text', required: true },
        { key: 'amount', label: 'Amount', type: 'money', required: true }
      ],
      columns: [{ key: 'date' }, 'description', 'category',
        { label: 'Amount', num: true, html: (r) => '<span class="' + (r.type === 'Income' ? 't-good' : '') + '">' + (r.type === 'Income' ? '+' : '−') + U.money(r.amount).replace('−', '') + '</span>', text: (r) => r.amount }]
    },
    customers: {
      label: 'Customers', singular: 'customer', sort: (a, b) => a.name.localeCompare(b.name),
      fields: [
        { key: 'name', label: 'Business or person', type: 'text', required: true },
        { key: 'contact', label: 'Main contact', type: 'text' },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'phone', label: 'Phone', type: 'text' },
        { key: 'segment', label: 'Segment', type: 'select', options: ['Commercial', 'Residential', 'Strata', 'Government', 'Other'], def: 'Commercial' },
        { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Inactive'], def: 'Active' },
        { key: 'satisfaction', label: 'Last satisfaction score (0–10)', type: 'number', min: 0, max: 10 },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ],
      columns: ['name', 'contact', 'segment',
        { label: 'Revenue, 12 months', num: true, text: (r, d) => U.sum(d.invoices.filter((i) => i.customerId === r.id && i.status !== 'Draft' && U.until(i.issueDate) >= -365), (i) => i.amount), fmt: 'money' },
        { label: 'Last invoice', text: (r, d) => { const l = d.invoices.filter((i) => i.customerId === r.id && i.status !== 'Draft').map((i) => i.issueDate).sort().pop(); return l ? U.fmtDate(l) : '—'; } },
        { label: 'Status', html: (r) => pill(r.status === 'Active' ? 'good' : 'muted', r.status), text: (r) => r.status }]
    },
    deals: {
      label: 'Deals', singular: 'deal', sort: (a, b) => (Number(b.value) || 0) - (Number(a.value) || 0),
      fields: [
        { key: 'name', label: 'Deal name', type: 'text', required: true },
        { key: 'customerId', label: 'Customer (if existing)', type: 'ref', ref: 'customers' },
        { key: 'stage', label: 'Stage', type: 'select', options: ['Lead', 'Qualified', 'Quoted', 'Negotiation', 'Won', 'Lost'], def: 'Lead' },
        { key: 'value', label: 'Value', type: 'money', required: true },
        { key: 'expectedClose', label: 'Expected close', type: 'date', def: () => U.offset(30) },
        { key: 'source', label: 'Lead source', type: 'select', options: ['Referral', 'Google Ads', 'Website', 'Facebook/Instagram', 'Repeat customer', 'Other'], def: 'Referral' },
        { key: 'owner', label: 'Owner', type: 'text' }
      ],
      columns: ['name', { label: 'Customer', text: (r, d) => refName(d, 'customers', r.customerId) || '—' }, 'stage', { key: 'value', num: true }, { key: 'expectedClose' }, 'source']
    },
    campaigns: {
      label: 'Campaigns', singular: 'campaign', sort: (a, b) => (b.startDate || '').localeCompare(a.startDate || ''),
      fields: [
        { key: 'name', label: 'Campaign', type: 'text', required: true },
        { key: 'channel', label: 'Channel', type: 'select', options: ['Google Ads', 'Facebook/Instagram', 'Email', 'Referral program', 'Print', 'Other'], def: 'Google Ads' },
        { key: 'startDate', label: 'Start', type: 'date', def: () => U.offset(0) },
        { key: 'endDate', label: 'End', type: 'date' },
        { key: 'spend', label: 'Spend', type: 'money' },
        { key: 'leads', label: 'Leads', type: 'number' },
        { key: 'customersWon', label: 'Customers won', type: 'number' }
      ],
      columns: ['name', 'channel', { key: 'startDate' }, { key: 'spend', num: true }, { key: 'leads', num: true },
        { label: 'Cost per lead', num: true, text: (r) => (Number(r.leads) ? Number(r.spend) / Number(r.leads) : 0), fmt: 'money' },
        { key: 'customersWon', num: true }]
    },
    products: {
      label: 'Products and services', singular: 'product or service', sort: (a, b) => a.name.localeCompare(b.name),
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true },
        { key: 'type', label: 'Kind', type: 'select', options: KINDS, def: 'Service', help: 'Bookings and quotes show a request form on the store instead of a Buy button.' },
        { key: 'category', label: 'Category', type: 'text' },
        { key: 'price', label: 'Price (inc. GST)', type: 'money', required: true },
        { key: 'priceLabel', label: 'Price wording (optional)', type: 'text', help: 'e.g. "from $2,450" or "per hour". Leave blank to show the price.' },
        { key: 'compareAtPrice', label: 'Was price (optional)', type: 'money', help: 'Shown crossed out on the store when higher than the price.' },
        { key: 'unitCost', label: 'Cost to deliver', type: 'money' },
        { key: 'unitsSoldMonth', label: 'Sold per month (offline)', type: 'number' },
        { key: 'online', label: 'Sell on the online store', type: 'select', options: ['No', 'Yes'], def: 'No' },
        { key: 'summary', label: 'Short description (store card)', type: 'text', showIf: (r) => r.online === 'Yes' },
        { key: 'description', label: 'Full description (store page)', type: 'textarea', showIf: (r) => r.online === 'Yes' },
        { key: 'image', label: 'Photo', type: 'image', showIf: (r) => r.online === 'Yes' },
        { key: 'stockQty', label: 'Stock available to sell online', type: 'number', showIf: (r) => r.type === 'Physical product' },
        { key: 'stripeLink', label: 'Stripe Payment Link', type: 'url', showIf: (r) => r.online === 'Yes' && r.type !== 'Booking or quote', help: 'Create it in Stripe → Payment Links, then paste it here (starts with https://buy.stripe.com/).' },
        { key: 'deliveryInfo', label: 'How the customer receives it', type: 'textarea', showIf: (r) => r.type === 'Digital product', help: 'Private note for you, e.g. the download link you set as the Stripe confirmation page.' },
        { key: 'seoTitle', label: 'Search engine title (optional)', type: 'text', showIf: (r) => r.online === 'Yes' },
        { key: 'seoDescription', label: 'Search engine description (optional)', type: 'text', showIf: (r) => r.online === 'Yes', help: 'About 120–155 characters.' }
      ],
      columns: ['name', 'type', { key: 'price', num: true },
        { label: 'Margin', num: true, html: (r) => { const m = Number(r.price) ? (1 - Number(r.unitCost) / Number(r.price)) * 100 : 0; return '<span class="' + (m < 30 ? 't-warn' : '') + '">' + U.pct(m) + '</span>'; }, text: (r) => (Number(r.price) ? (1 - Number(r.unitCost) / Number(r.price)) * 100 : 0) },
        { label: 'Stock', num: true, text: (r) => r.type === 'Physical product' ? (Number(r.stockQty) || 0) : '' },
        { label: 'Online', html: (r) => sp(STATUS.product(r)), text: (r) => STATUS.product(r).text }]
    },
    jobs: {
      label: 'Jobs', singular: 'job', sort: (a, b) => (a.status === 'Done') - (b.status === 'Done') || (a.dueDate || '').localeCompare(b.dueDate || ''),
      fields: [
        { key: 'title', label: 'Job', type: 'text', required: true },
        { key: 'customerId', label: 'Customer', type: 'ref', ref: 'customers' },
        { key: 'dueDate', label: 'Due date', type: 'date', required: true, def: () => U.offset(7) },
        { key: 'status', label: 'Status', type: 'select', options: ['Scheduled', 'In progress', 'Done'], def: 'Scheduled' },
        { key: 'completedDate', label: 'Completed on', type: 'date', showIf: (r) => r.status === 'Done' },
        { key: 'rework', label: 'Needed rework', type: 'select', options: ['No', 'Yes'], def: 'No' },
        { key: 'value', label: 'Job value', type: 'money' }
      ],
      columns: ['title', { label: 'Customer', text: (r, d) => refName(d, 'customers', r.customerId) }, { key: 'dueDate' }, { key: 'value', num: true },
        { label: 'Status', html: (r) => sp(STATUS.job(r)), text: (r) => STATUS.job(r).text }]
    },
    inventory: {
      label: 'Stock items', singular: 'stock item', sort: (a, b) => a.name.localeCompare(b.name),
      fields: [
        { key: 'name', label: 'Item', type: 'text', required: true },
        { key: 'sku', label: 'SKU', type: 'text' },
        { key: 'location', label: 'Location', type: 'text', def: 'Warehouse' },
        { key: 'qty', label: 'Quantity on hand', type: 'number', required: true },
        { key: 'reorderPoint', label: 'Reorder when at or below', type: 'number' },
        { key: 'unitCost', label: 'Unit cost', type: 'money' },
        { key: 'supplier', label: 'Supplier', type: 'text' }
      ],
      columns: ['name', 'sku', 'location', { key: 'qty', num: true }, { key: 'reorderPoint', num: true },
        { label: 'Stock value', num: true, text: (r) => (Number(r.qty) || 0) * (Number(r.unitCost) || 0), fmt: 'money' },
        { label: 'Status', html: (r) => sp(STATUS.stock(r)), text: (r) => STATUS.stock(r).text }]
    },
    projects: {
      label: 'Projects', singular: 'project', sort: (a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''),
      fields: [
        { key: 'name', label: 'Project', type: 'text', required: true },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'startDate', label: 'Start', type: 'date', def: () => U.offset(0) },
        { key: 'dueDate', label: 'Due', type: 'date', def: () => U.offset(60) },
        { key: 'budget', label: 'Budget', type: 'money' },
        { key: 'spent', label: 'Spent so far', type: 'money' },
        { key: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100 },
        { key: 'status', label: 'Status', type: 'select', options: ['Not started', 'On track', 'At risk', 'Done'], def: 'Not started' }
      ],
      columns: ['name', 'owner', { key: 'dueDate' },
        { label: 'Budget used', num: true, html: (r) => { const p = Number(r.budget) ? Number(r.spent) / Number(r.budget) * 100 : 0; return '<span class="' + (p > Number(r.progress || 0) + 10 ? 't-warn' : '') + '">' + U.pct(p) + '</span>'; }, text: (r) => (Number(r.budget) ? Number(r.spent) / Number(r.budget) * 100 : 0) },
        { label: 'Progress', num: true, text: (r) => U.pct(Number(r.progress) || 0) },
        { label: 'Status', html: (r) => sp(STATUS.project(r)), text: (r) => STATUS.project(r).text }]
    },
    tasks: {
      label: 'Tasks', singular: 'task', sort: (a, b) => (a.status === 'Done') - (b.status === 'Done') || (a.dueDate || '9').localeCompare(b.dueDate || '9'),
      fields: [
        { key: 'title', label: 'Task', type: 'text', required: true },
        { key: 'area', label: 'Area', type: 'select', options: ['General', 'Finance', 'Customers', 'Sales', 'Marketing', 'Operations', 'Inventory', 'Projects', 'Assets', 'People', 'Compliance', 'Risk', 'Strategy'], def: 'General' },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'dueDate', label: 'Due', type: 'date', def: () => U.offset(7) },
        { key: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'], def: 'Medium' },
        { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'], def: 'Open' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ],
      columns: [{ label: '', check: true }, 'title', 'area', 'owner', { key: 'dueDate' }, 'priority',
        { label: 'Status', html: (r) => sp(STATUS.task(r)), text: (r) => STATUS.task(r).text }]
    },
    assets: {
      label: 'Assets', singular: 'asset', sort: (a, b) => a.name.localeCompare(b.name),
      fields: [
        { key: 'name', label: 'Asset', type: 'text', required: true },
        { key: 'category', label: 'Category', type: 'select', options: ['Vehicle', 'Equipment', 'IT', 'Property', 'Software subscription'], def: 'Equipment' },
        { key: 'purchaseDate', label: 'Purchased', type: 'date' },
        { key: 'cost', label: 'Purchase cost', type: 'money' },
        { key: 'monthlyCost', label: 'Running cost per month', type: 'money' },
        { key: 'assignedTo', label: 'Assigned to', type: 'text' },
        { key: 'nextServiceDate', label: 'Next service or renewal', type: 'date' },
        { key: 'registrationDue', label: 'Registration due', type: 'date' },
        { key: 'warrantyEnd', label: 'Warranty ends', type: 'date' }
      ],
      columns: ['name', 'category', 'assignedTo', { key: 'cost', num: true }, { key: 'monthlyCost', num: true },
        { label: 'Next service or renewal', html: (r) => STATUS.date(r.nextServiceDate), text: (r) => r.nextServiceDate || '' },
        { label: 'Rego due', html: (r) => STATUS.date(r.registrationDue), text: (r) => r.registrationDue || '' }]
    },
    staff: {
      label: 'Team', singular: 'team member', sort: (a, b) => (a.status === 'Left') - (b.status === 'Left') || a.name.localeCompare(b.name),
      fields: [
        { key: 'name', label: 'Name', type: 'text', required: true },
        { key: 'role', label: 'Role', type: 'text' },
        { key: 'employment', label: 'Employment', type: 'select', options: ['Full-time', 'Part-time', 'Casual', 'Contractor'], def: 'Full-time' },
        { key: 'startDate', label: 'Start date', type: 'date' },
        { key: 'annualCost', label: 'Annual cost (wage + super)', type: 'money' },
        { key: 'reviewDue', label: 'Next performance review', type: 'date' },
        { key: 'certification', label: 'Key licence or certificate', type: 'text' },
        { key: 'certExpiry', label: 'Certificate expires', type: 'date' },
        { key: 'leaveDays', label: 'Annual leave balance (days)', type: 'number' },
        { key: 'status', label: 'Status', type: 'select', options: ['Active', 'Left'], def: 'Active' },
        { key: 'leftDate', label: 'Left on', type: 'date', showIf: (r) => r.status === 'Left' }
      ],
      columns: ['name', 'role', 'employment',
        { label: 'Review due', html: (r) => r.status === 'Left' ? '' : STATUS.date(r.reviewDue, 14), text: (r) => r.reviewDue || '' },
        { label: 'Certificate', html: (r) => U.esc(r.certification || '') + (r.certExpiry && r.status !== 'Left' ? ' · ' + STATUS.date(r.certExpiry) : ''), text: (r) => r.certification || '' },
        { key: 'leaveDays', num: true },
        { label: 'Status', html: (r) => pill(r.status === 'Active' ? 'good' : 'muted', r.status), text: (r) => r.status }]
    },
    compliance: {
      label: 'Compliance register', singular: 'compliance item', sort: (a, b) => (a.status === 'Done') - (b.status === 'Done') || (a.dueDate || '').localeCompare(b.dueDate || ''),
      fields: [
        { key: 'item', label: 'Item', type: 'text', required: true },
        { key: 'type', label: 'Type', type: 'select', options: ['Tax', 'Insurance', 'Licence', 'Safety', 'Vehicle', 'Contract', 'Privacy', 'Other'], def: 'Tax' },
        { key: 'dueDate', label: 'Due date', type: 'date', required: true, def: () => U.offset(30) },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'recurrence', label: 'Repeats', type: 'select', options: ['None', 'Monthly', 'Quarterly', 'Yearly'], def: 'None', help: 'When marked done, the next one is added automatically.' },
        { key: 'status', label: 'Status', type: 'select', options: ['Open', 'Done'], def: 'Open' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ],
      columns: [{ label: '', check: true }, 'item', 'type', { key: 'dueDate' }, 'owner', 'recurrence',
        { label: 'Status', html: (r) => sp(STATUS.compliance(r)), text: (r) => STATUS.compliance(r).text }]
    },
    risks: {
      label: 'Risk register', singular: 'risk', sort: (a, b) => ((parseInt(b.likelihood, 10) || 0) * (parseInt(b.impact, 10) || 0)) - ((parseInt(a.likelihood, 10) || 0) * (parseInt(a.impact, 10) || 0)),
      fields: [
        { key: 'title', label: 'Risk', type: 'text', required: true },
        { key: 'likelihood', label: 'Likelihood', type: 'select', options: LIKELIHOOD, def: LIKELIHOOD[2] },
        { key: 'impact', label: 'Impact', type: 'select', options: IMPACT, def: IMPACT[2] },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'control', label: 'Control or action', type: 'textarea' },
        { key: 'reviewDate', label: 'Next review', type: 'date', def: () => U.offset(90) }
      ],
      columns: ['title', { label: 'Likelihood', text: (r) => String(r.likelihood || '').replace(/^\d – /, '') }, { label: 'Impact', text: (r) => String(r.impact || '').replace(/^\d – /, '') },
        { label: 'Control', html: (r) => r.control ? U.esc(r.control) : '<span class="t-crit">No control yet</span>', text: (r) => r.control || '' }, 'owner',
        { label: 'Rating', html: (r) => sp(STATUS.risk(r)), text: (r) => STATUS.risk(r).text }]
    },
    goals: {
      label: 'Goals', singular: 'goal', sort: (a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''),
      fields: [
        { key: 'title', label: 'Goal', type: 'text', required: true },
        { key: 'period', label: 'Period', type: 'text', def: 'This quarter' },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'dueDate', label: 'Due', type: 'date', def: () => U.offset(90) },
        { key: 'progress', label: 'Progress (%)', type: 'number', min: 0, max: 100, def: 0 },
        { key: 'status', label: 'Status', type: 'select', options: ['On track', 'At risk', 'Off track', 'Done'], def: 'On track' }
      ],
      columns: ['title', 'period', 'owner', { key: 'dueDate' },
        { label: 'Progress', html: (r) => '<div class="mini-meter"><div style="width:' + U.clamp(Number(r.progress) || 0) + '%"></div></div> ' + U.pct(Number(r.progress) || 0), text: (r) => Number(r.progress) || 0 },
        { label: 'Status', html: (r) => sp(STATUS.goal(r)), text: (r) => r.status }]
    },
    documents: {
      label: 'Documents', singular: 'document', sort: (a, b) => a.title.localeCompare(b.title),
      fields: [
        { key: 'title', label: 'Title', type: 'text', required: true },
        { key: 'category', label: 'Category', type: 'select', options: ['SOP', 'Contract', 'Policy', 'Template', 'Other'], def: 'SOP' },
        { key: 'owner', label: 'Owner', type: 'text' },
        { key: 'link', label: 'Link (Google Drive, OneDrive, Dropbox…)', type: 'url' },
        { key: 'updated', label: 'Last reviewed', type: 'date', def: () => U.offset(0) }
      ],
      columns: ['title', 'category', 'owner',
        { label: 'Last reviewed', html: (r) => { const u = U.until(r.updated); return u != null && u < -365 ? '<span class="t-warn">' + U.fmtDate(r.updated) + '</span>' : U.fmtDate(r.updated); }, text: (r) => r.updated || '' },
        { label: 'Link', html: (r) => /^https?:\/\//i.test(r.link || '') ? '<a href="' + U.esc(r.link) + '" target="_blank" rel="noopener">Open</a>' : '—', text: (r) => r.link || '' }]
    }
  };

  Object.assign(SCHEMA, {
    orders: {
      label: 'Orders', singular: 'order', sort: (a, b) => (b.date || '').localeCompare(a.date || '') || (b.number || '').localeCompare(a.number || ''),
      fields: [
        { key: 'number', label: 'Order number', type: 'text', required: true, def: (d) => nextNumber(d.orders, 'number', 'ORD-', 1001) },
        { key: 'date', label: 'Order date', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'customerName', label: 'Customer name', type: 'text', required: true },
        { key: 'email', label: 'Customer email', type: 'email' },
        { key: 'phone', label: 'Phone', type: 'text' },
        { key: 'channel', label: 'Channel', type: 'select', options: ['Online store', 'Phone', 'In person', 'Marketplace'], def: 'Online store' },
        { key: 'productId', label: 'Product or service', type: 'ref', ref: 'products' },
        { key: 'qty', label: 'Quantity', type: 'number', def: 1, min: 1 },
        { key: 'total', label: 'Total paid (inc. GST)', type: 'money', help: 'Leave at 0 to use price × quantity.' },
        { key: 'discountCode', label: 'Discount code used', type: 'text' },
        { key: 'status', label: 'Status', type: 'select', options: ['New', 'Paid', 'Fulfilled', 'Refunded', 'Cancelled'], def: 'Paid', help: 'Paid orders add a bank transaction and take physical items out of stock.' },
        { key: 'fulfilment', label: 'Fulfilment', type: 'select', options: ['Ship', 'Pick up', 'Digital delivery', 'Book service'], def: 'Ship' },
        { key: 'address', label: 'Delivery address', type: 'textarea', showIf: (r) => r.fulfilment === 'Ship' },
        { key: 'tracking', label: 'Tracking number', type: 'text', showIf: (r) => r.fulfilment === 'Ship' },
        { key: 'fulfilledDate', label: 'Fulfilled on', type: 'date', showIf: (r) => r.status === 'Fulfilled' },
        { key: 'externalId', label: 'Stripe payment ID', type: 'text' },
        { key: 'notes', label: 'Notes', type: 'textarea' }
      ],
      columns: ['number', { key: 'date' }, 'customerName', { label: 'Item', text: (r, d) => (refName(d, 'products', r.productId) || '—') + (Number(r.qty) > 1 ? ' × ' + r.qty : '') }, 'fulfilment', { key: 'total', num: true },
        { label: 'Status', html: (r) => sp(STATUS.order(r)), text: (r) => STATUS.order(r).text }],
      rowActions: [{ act: 'order-fulfil', label: 'Mark fulfilled', show: (r) => r.status === 'Paid' }]
    },
    enquiries: {
      label: 'Enquiries and bookings', singular: 'enquiry', sort: (a, b) => (a.status === 'New') === (b.status === 'New') ? (b.date || '').localeCompare(a.date || '') : a.status === 'New' ? -1 : 1,
      fields: [
        { key: 'date', label: 'Received', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'name', label: 'Name', type: 'text', required: true },
        { key: 'email', label: 'Email', type: 'email' },
        { key: 'phone', label: 'Phone', type: 'text' },
        { key: 'type', label: 'Type', type: 'select', options: ['Booking', 'Quote', 'Question'], def: 'Quote' },
        { key: 'productId', label: 'About', type: 'ref', ref: 'products' },
        { key: 'preferredDate', label: 'Preferred date', type: 'date' },
        { key: 'message', label: 'Message', type: 'textarea' },
        { key: 'status', label: 'Status', type: 'select', options: ['New', 'Contacted', 'Quoted', 'Booked', 'Won', 'Lost'], def: 'New' },
        { key: 'value', label: 'Estimated value', type: 'money' }
      ],
      columns: [{ key: 'date' }, 'name', 'type', { label: 'About', text: (r, d) => refName(d, 'products', r.productId) || '—' }, { key: 'preferredDate' }, { key: 'value', num: true },
        { label: 'Status', html: (r) => sp(STATUS.enquiry(r)), text: (r) => r.status }],
      rowActions: [{ act: 'enquiry-deal', label: 'Add to pipeline', show: (r) => !r.dealId && !['Won', 'Lost'].includes(r.status) }]
    },
    discounts: {
      label: 'Discount codes', singular: 'discount code', sort: (a, b) => (b.startDate || '').localeCompare(a.startDate || ''),
      fields: [
        { key: 'code', label: 'Code', type: 'text', required: true, help: 'Create the same promotion code in Stripe and allow promotion codes on your Payment Links.' },
        { key: 'description', label: 'What it is for', type: 'text' },
        { key: 'kind', label: 'Discount type', type: 'select', options: ['Percent', 'Amount'], def: 'Percent' },
        { key: 'value', label: 'Value (% or $)', type: 'number', required: true },
        { key: 'startDate', label: 'Starts', type: 'date', def: () => U.offset(0) },
        { key: 'endDate', label: 'Ends', type: 'date', def: () => U.offset(30) },
        { key: 'limit', label: 'Maximum uses (0 = no limit)', type: 'number', def: 0 },
        { key: 'showOnSite', label: 'Advertise on the store', type: 'select', options: ['No', 'Yes'], def: 'No' }
      ],
      columns: ['code', 'description', { label: 'Discount', text: (r) => r.kind === 'Amount' ? U.money(r.value) + ' off' : (Number(r.value) || 0) + '% off' }, { key: 'endDate' },
        { label: 'Times used', num: true, text: (r, d) => d.orders.filter((o) => String(o.discountCode || '').toUpperCase() === String(r.code || '').toUpperCase() && !['Refunded', 'Cancelled'].includes(o.status)).length },
        { label: 'Status', html: (r, d) => sp(STATUS.discount(Object.assign({}, r, { uses: d.orders.filter((o) => String(o.discountCode || '').toUpperCase() === String(r.code || '').toUpperCase()).length }))), text: (r) => STATUS.discount(r).text }]
    },
    pages: {
      label: 'Website pages', singular: 'page', sort: (a, b) => (Number(a.order) || 0) - (Number(b.order) || 0),
      fields: [
        { key: 'title', label: 'Page title', type: 'text', required: true },
        { key: 'slug', label: 'Web address name', type: 'text', help: 'Short, lower case, e.g. "shipping". Made from the title if left blank.' },
        { key: 'body', label: 'Content', type: 'textarea', help: 'Blank lines start new paragraphs. Start a line with "## " for a heading or "- " for a bullet point.', rows: 10 },
        { key: 'menu', label: 'Show in the store menu', type: 'select', options: ['Yes', 'No'], def: 'No' },
        { key: 'published', label: 'Published', type: 'select', options: ['Yes', 'No'], def: 'Yes' },
        { key: 'order', label: 'Order in menu', type: 'number', def: 10 },
        { key: 'seoDescription', label: 'Search engine description', type: 'text' }
      ],
      columns: ['title', { label: 'Address', text: (r) => '#' + (r.slug || '') }, 'menu', { label: 'Words', num: true, text: (r) => String(r.body || '').split(/\s+/).filter(Boolean).length },
        { label: 'Status', html: (r) => pill(r.published === 'Yes' ? 'good' : 'muted', r.published === 'Yes' ? 'Published' : 'Draft'), text: (r) => r.published }]
    },
    posts: {
      label: 'Social and content', singular: 'post', sort: (a, b) => (b.date || '').localeCompare(a.date || ''),
      fields: [
        { key: 'date', label: 'Date', type: 'date', required: true, def: () => U.offset(1) },
        { key: 'channel', label: 'Channel', type: 'select', options: ['Facebook', 'Instagram', 'LinkedIn', 'Google Business', 'TikTok', 'Email newsletter', 'Blog'], def: 'Facebook' },
        { key: 'title', label: 'Topic or caption', type: 'textarea', required: true },
        { key: 'productId', label: 'Promotes', type: 'ref', ref: 'products' },
        { key: 'status', label: 'Status', type: 'select', options: ['Idea', 'Drafted', 'Scheduled', 'Posted'], def: 'Idea' },
        { key: 'link', label: 'Link to the post', type: 'url' },
        { key: 'reach', label: 'Reach or views', type: 'number' },
        { key: 'clicks', label: 'Clicks', type: 'number' }
      ],
      columns: [{ key: 'date' }, 'channel', { label: 'Post', text: (r) => String(r.title || '').slice(0, 80) + (String(r.title || '').length > 80 ? '…' : '') }, { key: 'reach', num: true }, { key: 'clicks', num: true },
        { label: 'Status', html: (r) => sp(STATUS.post(r)), text: (r) => STATUS.post(r).text }]
    },
    reviews: {
      label: 'Reviews', singular: 'review', sort: (a, b) => (b.date || '').localeCompare(a.date || ''),
      fields: [
        { key: 'date', label: 'Date', type: 'date', required: true, def: () => U.offset(0) },
        { key: 'platform', label: 'Platform', type: 'select', options: ['Google', 'Facebook', 'Website', 'Other'], def: 'Google' },
        { key: 'customer', label: 'Reviewer', type: 'text', required: true },
        { key: 'rating', label: 'Stars', type: 'select', options: ['5', '4', '3', '2', '1'], def: '5' },
        { key: 'text', label: 'What they said', type: 'textarea' },
        { key: 'response', label: 'Your reply', type: 'textarea', help: 'Copy your reply here once it is posted, so the app knows it is answered.' },
        { key: 'showOnSite', label: 'Show on the store', type: 'select', options: ['No', 'Yes'], def: 'No' }
      ],
      columns: [{ key: 'date' }, 'platform', 'customer', { label: 'Stars', html: (r) => '<span class="stars" aria-label="' + r.rating + ' out of 5">' + '★'.repeat(Number(r.rating) || 0) + '<span class="off">' + '★'.repeat(5 - (Number(r.rating) || 0)) + '</span></span>', text: (r) => Number(r.rating) },
        { label: 'Review', text: (r) => String(r.text || '').slice(0, 90) + (String(r.text || '').length > 90 ? '…' : '') },
        { label: 'Status', html: (r) => sp(STATUS.review(r)), text: (r) => STATUS.review(r).text }]
    }
  });

  function nextNumber(list, key, prefix, start) {
    const nums = (list || []).map((r) => parseInt(String(r[key] || '').replace(/\D/g, ''), 10)).filter(Number.isFinite);
    return prefix + (nums.length ? Math.max(...nums) + 1 : start);
  }

  // Display name used in search results and alerts.
  SCHEMA.title = function (coll, r) { return r.name || r.title || r.item || r.number || r.code || r.customer || r.supplier || r.description || ''; };

  const MODULES = [
    { id: 'dashboard', label: 'Dashboard', title: 'Dashboard' },
    { id: 'finance', label: 'Finance and cash', title: 'Finance and cash flow', group: 'Money', colls: ['invoices', 'bills', 'transactions'] },
    { id: 'customers', label: 'Customers', title: 'Customers', group: 'Growth', colls: ['customers'] },
    { id: 'sales', label: 'Sales pipeline', title: 'Sales pipeline', group: 'Growth', colls: ['deals'] },
    { id: 'marketing', label: 'Marketing', title: 'Marketing', group: 'Growth', colls: ['campaigns'] },
    { id: 'products', label: 'Products and pricing', title: 'Products and pricing', group: 'Growth', colls: ['products'] },
    { id: 'store', label: 'Online store', title: 'Online store', group: 'Online', colls: ['products', 'discounts'] },
    { id: 'orders', label: 'Orders', title: 'Orders', group: 'Online', colls: ['orders'] },
    { id: 'enquiries', label: 'Enquiries and bookings', title: 'Enquiries and bookings', group: 'Online', colls: ['enquiries'] },
    { id: 'website', label: 'Website and SEO', title: 'Website and SEO', group: 'Online', colls: ['pages'] },
    { id: 'social', label: 'Social and content', title: 'Social media and content', group: 'Online', colls: ['posts'] },
    { id: 'reviews', label: 'Reviews', title: 'Reviews and reputation', group: 'Online', colls: ['reviews'] },
    { id: 'operations', label: 'Jobs and operations', title: 'Jobs and operations', group: 'Operations', colls: ['jobs'] },
    { id: 'inventory', label: 'Inventory', title: 'Inventory', group: 'Operations', colls: ['inventory'] },
    { id: 'projects', label: 'Projects', title: 'Projects', group: 'Operations', colls: ['projects'] },
    { id: 'tasks', label: 'Tasks', title: 'Tasks', group: 'Operations', colls: ['tasks'] },
    { id: 'assets', label: 'Assets', title: 'Assets and equipment', group: 'Operations', colls: ['assets'] },
    { id: 'people', label: 'People', title: 'People and HR', group: 'People', colls: ['staff'] },
    { id: 'compliance', label: 'Compliance', title: 'Compliance and tax deadlines', group: 'Governance', colls: ['compliance'] },
    { id: 'risks', label: 'Risk', title: 'Risk management', group: 'Governance', colls: ['risks'] },
    { id: 'strategy', label: 'Strategy and goals', title: 'Strategy and goals', group: 'Governance', colls: ['goals'] },
    { id: 'documents', label: 'Documents', title: 'Documents and SOPs', group: 'Governance', colls: ['documents'] },
    { id: 'assistant', label: 'Assistant', title: 'Business assistant', group: 'Tools' },
    { id: 'settings', label: 'Settings and data', title: 'Settings and data', group: 'Tools' }
  ];

  const G = typeof window !== 'undefined' ? window : globalThis;
  G.SCHEMA = SCHEMA; G.MODULES = MODULES; G.KINDS = KINDS; G.nextNumber = nextNumber; G.STATUS = STATUS; G.refName = refName; G.pill = pill;
  G.COLLECTIONS = Object.keys(SCHEMA).filter((k) => typeof SCHEMA[k] === 'object');
})();
