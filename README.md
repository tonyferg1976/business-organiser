# Business Command Centre

A platform that lets a business owner manage, assess and monitor every part of their business, and run their online presence and online store, from one place. It is designed to become a multi-tenant SaaS product. *(Working name.)*

## What's in this repository

| Path | What it is |
| --- | --- |
| [`app/`](app/) | The working app (version 2): sign-in with encrypted data, every business module, the online store, orders, enquiries, website and SEO, social media and reviews. Runs in the browser with no server. |
| [`docs/product-plan.md`](docs/product-plan.md) | The product plan: vision, users, modules, health score, integrations, SaaS architecture, pricing, roadmap and risks |

## Running the app

There is nothing to install.

- **Online with GitHub Pages:** in this repo go to **Settings → Pages**, set the source to **Deploy from a branch**, choose `main` and `/ (root)`, then save. After a minute the app is at [tonyferg1976.github.io/business-organiser](https://tonyferg1976.github.io/business-organiser/).
- **On your computer:** download or clone the repo and open `app/index.html` in Chrome, Edge, Safari or Firefox.

The first time you open it on a device, you create a login. You can start with sample data for a fictional electrical contractor, "Ridgeline Electrical", or start empty. **Settings and data** can reset to the sample or clear everything later.

## Login and security

- Every device has its own login. Your password is turned into an encryption key (PBKDF2, 310,000 rounds) that locks all the app's data with AES-256-GCM before it is saved in the browser. The password itself is never stored or sent anywhere.
- Without the password, the saved data is unreadable, even to someone with access to the computer or browser. **A forgotten password cannot be recovered**, so export backups regularly (**Settings and data → Export backup**). Backups are not encrypted: store them somewhere safe.
- After 5 wrong attempts, sign-in pauses for 30 seconds or longer. The app signs you out after 30 minutes without activity (adjustable), and reloading the page always asks for the password.
- If data was entered before the login existed, it is kept and encrypted when you create the login.
- Because the data never leaves the device, your business partner has their own separate copy. Moving data between devices is done with Export and Import backup. Shared data with individual accounts needs a server, which is the next stage in the roadmap.

## Online store

The app builds a complete public store page from your data. It includes only items marked "Sell on the online store", published website pages, reviews you choose to show, and your website settings. No other business data goes into it.

- **Selling:** physical products (with stock that goes down as orders are paid), fixed-price services, digital products, and bookings or quotes (which show a request form instead of a Buy button).
- **Payments:** each item links to a Stripe Payment Link, so customers pay on Stripe's secure checkout with card, Apple Pay or Google Pay. Items without a link show "Ask about this" instead of "Buy now".
- **Enquiries:** booking, quote and question forms open the customer's email app addressed to you, or post to a form service such as Formspree if you add its address.
- **Search engines:** page title and description, sharing previews, and structured data for your business, products and review rating.
- **Publishing:** **Online store → Storefront and publishing → Download store page**, then upload the `index.html` file to a `store` folder in this repository. It appears at `…github.io/business-organiser/store/`. Re-upload after changes. Step-by-step instructions for publishing and for Stripe are in the app.
- **Orders from Stripe:** export payments from Stripe as a CSV and use **Orders → Import payments from Stripe**. Payments already imported are skipped.

## What works

| Area | What you can do |
| --- | --- |
| Dashboard | Health score (0–100) from 9 areas, each with the reason behind it; cash and forecast; key numbers including online sales; alerts you can turn into tasks or dismiss; deadlines in the next 60 days; tasks due this week |
| Finance and cash | Invoices, bills and bank transactions; marking an invoice, bill or order paid adds the bank transaction automatically; 13-week cash forecast with what-if scenarios; profit and loss; revenue by month; debtors ageing |
| Customers | Customer records, revenue per customer, concentration, Net Promoter Score, customers going quiet |
| Sales pipeline | Deals on a board by stage, move them forward or mark won/lost; weighted pipeline and win rate |
| Marketing | Campaigns by channel, cost per lead and cost per new customer |
| Products and pricing | Price list, margins, sales value, low-margin warnings |
| **Online store** | Catalogue with photos, descriptions, Stripe links and online stock; discount codes; sales by week; best sellers; a list of what to fix before customers can buy; store preview, download and publishing guide |
| **Orders** | Online and phone orders; fulfilment (ship, pick up, digital, book service) with tracking; paid orders adjust stock and cash; refunds reverse both; Stripe CSV import |
| **Enquiries and bookings** | Booking, quote and question requests; one click adds a quote to the sales pipeline |
| **Website and SEO** | Store name, branding colours, home page text, contact details, social links, search description; pages (About, FAQ, policies); a 14-point website checklist |
| **Social and content** | Content calendar across Facebook, Instagram, LinkedIn, Google Business, email and blog; reach and clicks; missed posts |
| **Reviews** | Reviews from Google, Facebook and the website; average rating; replies; choose which appear on the store |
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
| Assistant | Plain-English answers worked out from your records, including online sales, enquiries, reviews, social and website |
| Settings and data | Account and password, auto sign-out, targets, forecast assumptions, health score weights, backup, import, CSV export, reset |

Every table can be searched, sorted and filtered, and every record can be added, edited and deleted. **Search everything** in the header looks across all modules.

## How the app is built

Plain HTML, CSS and JavaScript, no build step and no dependencies apart from Google Fonts.

| File | Purpose |
| --- | --- |
| `app/js/auth.js` | Login screens and encrypted storage (Web Crypto) |
| `app/js/schema.js` | Every record type, its fields and table columns, and the module list |
| `app/js/seed.js` | Sample data, dated relative to today, and default settings |
| `app/js/store.js` | Data in memory, plus the rules that keep records in step (payments, stock, repeating compliance items) |
| `app/js/metrics.js` | All calculations: cash, P&L, forecast, online sales, website checklist, health score, alerts, search |
| `app/js/storefront.js` | Builds the public store page |
| `app/js/importer.js` | Reads Stripe CSV exports |
| `app/js/assistant.js` | The rule-based assistant |
| `app/js/views.js` | Each screen |
| `app/js/app.js` | Navigation, forms and button handling |
| `app/js/charts.js`, `app/js/util.js` | Chart and helper functions |

The record definitions in `schema.js` and the calculations in `metrics.js` are written to carry over to the full-stack SaaS version described in the product plan.

## Known limits of version 2

- Data stays on one device per login; there is no shared data between people yet.
- New Stripe payments are brought in by CSV import, not automatically, and Stripe Payment Links are created in Stripe by hand.
- The store page is republished by downloading and uploading it after changes.
- No live connection to Xero, MYOB, banks, payroll or social media accounts.
- The assistant follows rules rather than using an AI model.
- Amounts include GST, and the P&L is a management view, not a tax report.

## Status

Version 2 working app. Next steps are in the [product plan](docs/product-plan.md#risks-open-questions-and-next-steps).
