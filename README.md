# Business Command Centre

A platform that lets a business owner manage, assess and monitor every part of their business from one place, designed to become a multi-tenant SaaS product. *(Working name.)*

## What's in this repository

| Path | What it is |
| --- | --- |
| [`app/`](app/) | The working app (version 1): every module, a live Business Health Score, alerts, a cash forecast and an assistant. Runs in the browser with no server. |
| [`docs/product-plan.md`](docs/product-plan.md) | The product plan: vision, users, the 16 modules, health score, integrations, SaaS architecture, pricing, roadmap and risks |

## Running the app

There is nothing to install.

- **Online with GitHub Pages:** in this repo go to **Settings → Pages**, set the source to **Deploy from a branch**, choose `main` and `/ (root)`, then save. After a minute the app is at [tonyferg1976.github.io/business-organiser](https://tonyferg1976.github.io/business-organiser/).
- **On your computer:** download or clone the repo and open `app/index.html` in Chrome, Edge, Safari or Firefox.

The app opens with sample data for a fictional electrical contractor, "Ridgeline Electrical". To use your own data, go to **Settings and data → Clear everything and start with my own data**. **Reset to sample data** brings the demo back.

### Where the data is kept

Version 1 saves everything in the browser you use (localStorage) on that device. That means:

- Each person and each browser has their own copy; nothing is shared or sent anywhere.
- Clearing browser data deletes it. Use **Settings and data → Export backup** regularly, and **Import backup** to restore it or move it to another computer.
- **Export all tables (.csv)** gives a spreadsheet-friendly copy of every record.

Shared, multi-user storage with sign-in is the next stage (see the roadmap in the product plan).

## What works

| Area | What you can do |
| --- | --- |
| Dashboard | Health score (0–100) from 8 areas, each with the reason behind it; cash and forecast; key numbers; alerts you can turn into tasks or dismiss; deadlines in the next 60 days; tasks due this week |
| Finance and cash | Invoices, bills and bank transactions; marking an invoice or bill paid adds the bank transaction automatically; 13-week cash forecast with what-if scenarios; profit and loss; revenue by month; debtors ageing |
| Customers | Customer records, revenue per customer, concentration, Net Promoter Score, customers going quiet |
| Sales pipeline | Deals on a board by stage, move them forward or mark won/lost; weighted pipeline and win rate |
| Marketing | Campaigns by channel, cost per lead and cost per new customer |
| Products and pricing | Price list, margins, sales value, low-margin warnings |
| Jobs and operations | Jobs with due dates, on-time rate, rework rate, overdue jobs |
| Inventory | Stock levels, reorder points, stock value, out-of-stock alerts |
| Projects | Budgets, spend vs progress, at-risk projects |
| Tasks | Task list with owners, priorities and due dates; tick to complete |
| Assets | Vehicles, equipment, IT and subscriptions, with service, registration and warranty dates |
| People | Team records, wage cost, turnover, reviews, certificates and leave |
| Compliance | Tax, insurance, licence and safety deadlines; repeating items create the next one when ticked off |
| Risk | Risk register with likelihood × impact rating and a heat map |
| Strategy and goals | Goals with progress and status |
| Documents | Links to SOPs, contracts, policies and templates, with review dates |
| Assistant | Plain-English answers worked out from your records (cash, debtors, profit, customers, compliance and more) |
| Settings and data | Targets, forecast assumptions, health score weights, backup, import, CSV export, reset |

Every table can be searched, sorted and filtered, and every record can be added, edited and deleted. **Search everything** in the header looks across all modules.

## How the app is built

Plain HTML, CSS and JavaScript, no build step and no dependencies apart from Google Fonts.

| File | Purpose |
| --- | --- |
| `app/js/schema.js` | Every record type, its fields and table columns, and the module list |
| `app/js/seed.js` | Sample data, dated relative to today |
| `app/js/store.js` | Saving and loading, plus the rules that keep records in step (payments, repeating compliance items) |
| `app/js/metrics.js` | All calculations: cash, P&L, forecast, health score, alerts, upcoming dates, search |
| `app/js/assistant.js` | The rule-based assistant |
| `app/js/views.js` | Each screen |
| `app/js/app.js` | Navigation, forms and button handling |
| `app/js/charts.js`, `app/js/util.js` | Chart and helper functions |

The record definitions in `schema.js` and the calculations in `metrics.js` are written to carry over to the full-stack SaaS version described in the product plan.

## Known limits of version 1

- Data stays in one browser; there are no user accounts or sharing yet.
- No live connection to Xero, MYOB, banks or payroll. Records are entered by hand or restored from a backup.
- The assistant follows rules rather than using an AI model, so it handles the common questions listed in the app.
- Amounts include GST, and the P&L is a management view, not a tax report.

## Status

Version 1 working app. Next steps are in the [product plan](docs/product-plan.md#risks-open-questions-and-next-steps).
