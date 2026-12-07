# Business Command Centre – Product Plan

*Working name · last updated 7 December 2026*

## Vision and product summary

Business Command Centre (working name) is one platform where an owner sees the health of every part of their business, spots problems early and acts on them. It does not replace the accounting package or the CRM on day one. It sits on top of them, pulls their data together, and adds the tracking most small businesses keep in spreadsheets or in their heads.

**The core promise:** open one screen each morning and know, in under two minutes, whether the business is healthy, what needs attention today, and what is coming in the next 90 days.

**Three jobs the product does:**

1. **Manage:** run day-to-day work such as tasks, customers, staff, assets, suppliers, contracts and compliance deadlines.
2. **Assess:** measure performance against targets and benchmarks, scored by area, so the owner knows where the business is strong and where it is weak.
3. **Monitor:** watch the numbers continuously and raise alerts before a problem becomes a crisis (cash running low, a big customer going quiet, a licence about to expire).

**Design principles:**

- **Connect first, enter second.** Pull data from tools the business already uses (Xero, MYOB, QuickBooks, Shopify, Stripe, Google Workspace, Microsoft 365). Manual entry is a fallback.
- **Modular.** Every area of the business is a module a customer can switch on or off. This keeps the product simple for a sole trader and deep enough for a 100-person company.
- **Insight over data.** Every screen answers "so what?" with a status, a trend and a suggested next action.
- **Built for SaaS from day one.** Multi-tenant, role-based, billable per module and per seat, even while the first customer is your own business.
- **Australian-first, global-ready.** GST, BAS, Single Touch Payroll and superannuation built in; currency, tax and compliance rules kept configurable for other markets later.

## Target users and positioning

The first market is owner-operated businesses with 1 to 50 staff and $250k to $20m in annual revenue. They have outgrown spreadsheets but cannot justify an ERP like NetSuite or a full-time CFO.

| Persona | Who they are | What they need most |
| --- | --- | --- |
| Owner-operator | Runs the business, wears every hat, 5 to 30 staff | A single daily view, cash forecast, alerts, less admin |
| General manager / ops lead | Runs day-to-day for an owner | Task, staff, supplier and project tracking; reporting up |
| Bookkeeper / accountant | External, serves many clients | Clean financial data, compliance calendar, multi-client access |
| Team member | Staff using parts of the system | Their tasks, timesheets, leave, training, documents |
| Investor / board member | Read-only stakeholder | Monthly KPI pack and board report |
| Advisor / franchisor (later) | Oversees many businesses | Portfolio view across many tenants, benchmarking |

**Positioning:** "The operating system for running a small business." Accounting tools tell you what happened. CRMs track sales. Project tools track work. This platform connects all of them, scores the whole business and tells you what to do next.

**Competitive landscape to study before building:** Fathom, Spotlight Reporting and Syft (financial reporting and KPIs), Zoho One and Odoo (all-in-one suites), Monday.com and ClickUp (work management), and Databox (dashboards). The gap is a product that combines whole-of-business scoring, operational modules and plain-English guidance in one place, priced for small businesses.

**Accountants as a channel:** bookkeepers and accountants each serve dozens of clients. A partner program that lets them manage all their clients from one login is the fastest route to scale in the SaaS phase.

## Platform structure

The platform has four layers: integrations bring data in, a shared foundation links it, 16 modules in five groups work on it, and an insight layer turns it into a score, alerts and advice.

```mermaid
flowchart BT
    INT["Integrations<br/>Xero · MYOB · QuickBooks · bank feeds · Stripe · Shopify · payroll · CRM · Google / Microsoft 365"]
    FND["Shared foundation<br/>Common data model · tasks · files · custom fields · roles and permissions · audit log"]
    M["Money<br/>Finance and cash · Invoices and bills · Tax and BAS"]
    G["Growth<br/>Sales pipeline · Customers and CRM · Marketing · Products/pricing"]
    O["Operations<br/>Processes/SOPs · Inventory · Projects/tasks · Asset register"]
    P["People<br/>Staff records · Rosters and leave · Performance · Training and WHS"]
    V["Governance<br/>Compliance · Risk register · Strategy and OKRs · Documents"]
    INS["Insight layer: what the owner sees<br/>Business Health Score · home dashboard · alerts · AI assistant · reports"]
    INT --> FND
    FND --> M & G & O & P & V
    M & G & O & P & V --> INS
```

Every module writes to the same data model, so a customer, staff member or asset appears once and links everywhere. The health score reads from all five groups at once.

## Modules in detail

There are 16 modules in five groups. Each lists what it tracks and the KPIs it feeds into the health score.

### Money

**1. Finance and cash flow**

- Tracks: revenue, expenses, gross and net profit, P&L, balance sheet, bank balances, budgets vs actuals, 13-week cash forecast, scenario planning ("what if we hire two people?"), loans and finance facilities.
- KPIs: cash runway (weeks), gross margin %, net margin %, burn rate, budget variance %, current ratio, break-even point.

**2. Receivables and payables**

- Tracks: invoices issued and owed, ageing, overdue chasers, bills due, supplier payment terms, payment runs.
- KPIs: debtor days (DSO), creditor days (DPO), % of invoices overdue, bad-debt write-offs.

**3. Tax and statutory obligations**

- Tracks: GST/BAS periods, PAYG withholding and instalments, superannuation guarantee due dates, payroll tax, FBT, income tax provisioning, ATO account balance.
- KPIs: obligations due in 30 days, lodgements on time %, tax set aside vs estimated liability.

### Customers and growth

**4. Sales and pipeline**

- Tracks: leads, opportunities, pipeline stages, quotes, win/loss with reasons, sales targets by person and product, recurring revenue.
- KPIs: pipeline value, win rate, average deal size, sales cycle length, revenue vs target, MRR/ARR where relevant.

**5. Customers (CRM and service)**

- Tracks: customer records, contact history, segments, support tickets, complaints, feedback and reviews, customer concentration.
- KPIs: customer count, retention/churn %, customer lifetime value, NPS or CSAT, top-10 customers' share of revenue, average response and resolution time.

**6. Marketing**

- Tracks: campaigns, channels, spend, website traffic, social and email performance, lead sources, brand mentions and Google reviews.
- KPIs: cost per lead, customer acquisition cost (CAC), CAC to LTV ratio, conversion rate by channel, return on ad spend.

**7. Products and pricing**

- Tracks: product and service catalogue, cost to deliver, pricing history, margin by product, discounting.
- KPIs: margin by product/service, best and worst sellers, average discount %.

### Operations

**8. Operations and workflows**

- Tracks: standard operating procedures, recurring processes and checklists, job and order fulfilment, quality issues, turnaround times, capacity.
- KPIs: on-time delivery %, defect/rework rate, utilisation %, jobs in progress, cycle time.

**9. Inventory and supply chain**

- Tracks: stock levels across locations, reorder points, purchase orders, supplier performance, stocktakes, wastage.
- KPIs: stock turnover, days of stock on hand, stock-outs, dead stock value, supplier on-time %.

**10. Projects and tasks**

- Tracks: projects, milestones, tasks, owners, time spent, project budgets and profitability.
- KPIs: projects on track %, budget vs actual hours, overdue tasks, project margin.

**11. Assets and equipment**

- Tracks: asset register (vehicles, equipment, IT, property), purchase cost, depreciation, location, assigned person, maintenance schedules, warranties, insurance, registrations, software subscriptions and licences.
- KPIs: maintenance due/overdue, asset utilisation, total cost of ownership, subscription spend per month.

### People

**12. People and HR**

- Tracks: staff records, org chart, roles, onboarding and offboarding, contracts, award and pay rates, leave, timesheets, rosters, performance reviews, training and certifications, WHS incidents.
- KPIs: headcount, staff turnover %, revenue per employee, wage cost as % of revenue, leave liability, overdue reviews, expiring certifications, absenteeism, incident rate.

### Governance and direction

**13. Compliance and legal**

- Tracks: licences, permits, registrations, insurance policies, contracts and renewal dates, privacy and data obligations, WHS registers, policies and acknowledgements, trademarks and IP.
- KPIs: items expiring in 30/60/90 days, compliance tasks overdue, contracts up for renewal.

**14. Risk management**

- Tracks: risk register with likelihood and impact, controls, owners, incidents, business continuity plan, key-person dependencies, cyber-security checklist.
- KPIs: open high risks, risks without an owner or control, days since last review.

**15. Strategy and goals**

- Tracks: vision, annual goals, quarterly OKRs or "rocks", initiatives, SWOT, meeting cadence (weekly, monthly, quarterly), decisions log, board packs.
- KPIs: goals on track %, initiative completion, meeting actions closed.

**16. Documents and knowledge**

- Tracks: central document store linked to every module, templates, SOP library, version history, e-signatures.
- KPIs: SOP coverage of key processes, documents awaiting signature.

### Business valuation and exit readiness (cross-module)

A view that draws from every module to estimate what the business is worth (earnings multiple method) and how saleable it is: owner dependence, documented processes, customer concentration, recurring revenue and clean financials. Most owners never measure this, and it gives them a long-term reason to keep using the platform.

## Business Health Score, alerts and insights

The Business Health Score is the product's signature feature: one number from 0 to 100, built from eight area scores, refreshed daily. It turns 100+ metrics into something an owner can read in a glance and track over time.

| Area | Example inputs | Default weight |
| --- | --- | --- |
| Cash and liquidity | Runway, current ratio, cash vs forecast | 20% |
| Profitability | Gross and net margin vs target and industry | 15% |
| Growth | Revenue trend, pipeline cover, new customers | 15% |
| Customers | Retention, NPS, concentration risk, debtor days | 10% |
| Operations | On-time delivery, utilisation, stock health | 10% |
| People | Turnover, overdue reviews, wage % of revenue | 10% |
| Compliance and risk | Overdue obligations, expiring items, open high risks | 10% |
| Strategy | Goals on track, initiatives progressing | 10% |

Weights are adjustable per business, and each area shows green, amber or red with the metric that moved it.

**KPI framework**

- A library of 150+ predefined KPIs, each with a formula, data source, target and threshold.
- Custom KPIs built from any tracked field, with a simple formula builder.
- Targets set monthly, quarterly or yearly; actuals compared automatically.
- Industry benchmarks added once the SaaS has enough anonymised data (opt-in), so owners see how they compare with similar businesses.

**Alerts and monitoring**

- Rule-based alerts: "cash runway under 8 weeks", "customer X hasn't ordered in 60 days", "insurance expires in 30 days".
- Anomaly detection: unusual spend, a sudden revenue drop, a spike in complaints.
- Delivery by in-app inbox, email, SMS and push, with a daily digest and a weekly summary.
- Each alert links to the record and suggests a next action, which can be turned into a task in one click.

**AI assistant**

- Ask questions in plain English: "Why did profit fall last month?" or "Which customers are at risk of leaving?"
- Auto-written monthly business review and board pack with commentary.
- Forecasts for cash, revenue and stock needs.
- Suggested actions ranked by likely impact, and drafting of emails such as debtor chasers.
- Answers draw only on the tenant's own data and show which records they came from.

**Dashboards and reporting**

- Home dashboard: health score, today's alerts, cash position, this month vs target, upcoming deadlines.
- A dashboard per module, plus a drag-and-drop custom dashboard builder.
- Scheduled reports (PDF or email) and exports to Excel and CSV.
- Role-based views: the owner sees everything, a manager sees their area, staff see their own work.

## Integrations

Integrations decide whether owners adopt the product, so the accounting connectors come first and everything else follows demand.

| Priority | Category | Integrations |
| --- | --- | --- |
| 1 (MVP) | Accounting | Xero, MYOB, QuickBooks Online |
| 1 (MVP) | Banking | Bank feeds via Australian Consumer Data Right (CDR) providers such as Basiq |
| 1 (MVP) | Productivity | Google Workspace, Microsoft 365 (calendar, email, files) |
| 2 | Payments and commerce | Stripe, Square, Shopify, WooCommerce |
| 2 | Payroll and HR | Employment Hero, Deputy, Xero Payroll, KeyPay |
| 2 | CRM | HubSpot, Pipedrive, Salesforce |
| 3 | Marketing | Google Analytics, Meta Ads, Google Ads, Mailchimp, Google Business reviews |
| 3 | Operations | ServiceM8, simPRO, Tradify, Cin7, Unleashed |
| 3 | Communication | Slack, Microsoft Teams, Twilio SMS |
| 3 | Signing and documents | DocuSign, Dropbox, OneDrive |

**Approach**

- Build a common connector framework once (OAuth, scheduled sync, webhooks, field mapping, error handling), then add connectors cheaply.
- Use a unified API provider (such as Merge, Codat or Rutter) to reach many accounting and HR systems quickly, and build direct connectors for the highest-volume ones.
- Offer a public REST API and webhooks in the Business tier, plus Zapier and Make connectors, so customers can link anything we don't support.
- CSV import templates for every module, so a business can start even without integrations.

## SaaS architecture

Build it as a multi-tenant SaaS from the first line of code, even while your own business is the only tenant. Retrofitting tenancy, billing and permissions later costs far more than doing it now.

**Tenancy and accounts**

- Shared database with a `tenant_id` on every record, enforced by PostgreSQL row-level security so one customer can never see another's data.
- Hierarchy: Partner (accountant/franchisor) → Organisation → Business entity → Location/department. One login can belong to many organisations.
- Per-tenant settings: modules enabled, currency, financial year (July–June default for Australia), tax rules, branding.

**Identity and permissions**

- Email, Google and Microsoft sign-in; multi-factor authentication on by default; SSO (SAML) on the Enterprise tier.
- Role-based access with preset roles (Owner, Admin, Manager, Staff, Accountant, Viewer) plus custom roles, with permissions down to module and field level (for example, hide salaries from managers).
- Full audit log of who viewed or changed what.

**Suggested tech stack**

| Layer | Recommendation | Why |
| --- | --- | --- |
| Web app | Next.js (React, TypeScript) | Fast to build, strong ecosystem, good for dashboards |
| Mobile | React Native or a progressive web app first | Shares code with the web app |
| API | Node.js (NestJS) or Python (FastAPI), REST + webhooks | Clear structure for many modules |
| Database | PostgreSQL with row-level security | Reliable, relational, tenancy built in |
| Analytics store | Materialised views first; a warehouse (ClickHouse or BigQuery) later | Fast KPI and health-score queries at scale |
| Background jobs | Queue (BullMQ, Temporal or Celery) | Integration syncs, alerts, scheduled reports |
| Files | S3-compatible storage, encrypted | Documents and attachments |
| Billing | Stripe Billing | Subscriptions, per-seat and per-module pricing, GST invoices |
| Hosting | AWS Sydney region (ap-southeast-2) | Australian data residency, a common enterprise ask |
| AI | Claude API with retrieval over tenant data | Plain-English Q&A, summaries, forecasts commentary |

**Security and compliance**

- Encryption in transit (TLS) and at rest; integration tokens in a secrets vault.
- Daily backups with point-in-time recovery; tested restores.
- Meet the Australian Privacy Principles from day one; plan for SOC 2 Type II and ISO 27001 once selling to larger customers; GDPR readiness before entering Europe.
- Data export and account deletion on request, so customers never feel locked in.

**Product foundations every module shares**

- A common data model (people, organisations, money, dates, files, tasks) so modules link: a customer record shows their invoices, projects, tickets and contracts in one place.
- Shared components: tasks, comments, attachments, activity feed, notifications, custom fields, tags and search.
- Feature flags so modules and tiers can be switched on per tenant.
- Usage analytics inside the product to see which modules customers actually use.

## Pricing and packaging

Four tiers priced per business per month, with extra seats and add-on modules on top. The prices below are starting assumptions in AUD (excluding GST) to test with early customers, not researched figures.

| Tier | Price (AUD/month) | Who it's for | Includes |
| --- | --- | --- | --- |
| Starter | $49 | Sole traders, micro businesses | Finance, cash flow, compliance calendar, health score, 2 integrations, 2 users |
| Growth | $149 | 5 to 20 staff | All core modules, unlimited integrations, alerts, AI assistant (limited), 10 users |
| Business | $399 | 20 to 100 staff, multiple locations | Every module, multi-entity, custom dashboards and KPIs, API access, 30 users |
| Enterprise / Partner | Custom | Accountants, franchisors, groups | Portfolio view across clients, white-labelling, SSO, priority support |

**Pricing levers**

- Extra users at $10 to $15 per seat; light "staff" seats (timesheets, tasks, leave) cheaper or free to encourage adoption.
- Add-on modules for heavy areas (inventory, advanced HR, AI pack) so Starter stays affordable.
- 14-day free trial; annual billing at two months free.
- Partner program: wholesale pricing and a revenue share for accountants who bring clients.

## Roadmap

Build in five phases over about 15 months, using your own business as the first customer, and only move on when each gate is met. Timings assume a small dedicated team and are indicative.

```mermaid
flowchart TD
    P0["<b>Phase 0 · Foundation · months 0 to 2</b><br/>Multi-tenant core, sign-in and roles, common data model, billing set-up, Xero and MYOB connectors<br/>Clickable mockups of the home dashboard and health score"]
    P1["<b>Phase 1 · MVP in your own business · months 2 to 6</b><br/>Finance and cash flow, invoices and bills, tax and BAS calendar, compliance register, tasks<br/>Health Score v1, home dashboard, email alerts, weekly digest"]
    P2["<b>Phase 2 · Private beta · months 6 to 10</b><br/>Sales pipeline, customers, people and HR, asset register, risk register, strategy and goals<br/>Self-serve onboarding, billing live, 10 to 20 beta businesses"]
    P3["<b>Phase 3 · Public launch · months 10 to 15</b><br/>Operations, inventory, projects, marketing, documents, AI assistant, mobile app<br/>Accountant partner portal, Zapier connector, self-serve sign-up"]
    P4["<b>Phase 4 · Scale · month 15 onward</b><br/>Industry benchmarks, valuation and exit readiness, public API, custom dashboards<br/>SOC 2, enterprise and franchise features, NZ then UK and US"]
    P0 -->|"Gate: your own books syncing cleanly"| P1
    P1 -->|"Gate: you use it daily and it replaces your spreadsheets"| P2
    P2 -->|"Gate: 10 businesses paying and logging in weekly"| P3
    P3 -->|"Gate: 100 paying businesses, monthly churn under 3%"| P4
```

Phase 1 is the one that matters now: a narrow product you use every day teaches more than a broad one nobody uses. The gate numbers are suggested targets to adjust once real usage data arrives.

## Risks, open questions and next steps

The biggest risk is scope: trying to build all 16 modules at once. The roadmap answers this by proving the core (finance, health score, compliance) before going wide.

**Key risks**

| Risk | Mitigation |
| --- | --- |
| Scope too broad, never ships | Strict MVP; each module must earn its place with real usage |
| "Jack of all trades" vs specialist tools | Integrate with specialists rather than compete; win on the combined view and scoring |
| Integration upkeep (APIs change, syncs break) | Connector framework, monitoring, unified API provider |
| Data security breach | Row-level security, audits, pen testing, SOC 2 path |
| Owners don't log in after setup | Daily digest, mobile alerts, weekly AI summary that brings them back |
| AI gives a wrong financial answer | Show sources, label estimates, keep humans in the loop for anything filed with the ATO |

**Open questions**

- [ ] What industry is our own business in? That decides which operational modules matter first.
- [ ] Which accounting, payroll and CRM tools do we use today?
- [ ] Will we build this ourselves, with a team, or with an agency? That sets the stack and timeline.
- [ ] Is the long-term SaaS for all industries, or one vertical (trades, retail, professional services) first?
- [ ] Do we want accountants as a channel from the start?
- [ ] Working name: keep "Business Command Centre" or choose another?

**Next steps**

- [ ] Answer the open questions above.
- [ ] Interview 10 to 15 business owners about how they track their business today.
- [ ] Review competitors (Fathom, Spotlight, Syft, Zoho One, Odoo) hands-on.
- [ ] Turn Phase 1 into a detailed spec: data model, screens and user stories.
- [ ] Design clickable mockups of the home dashboard and health score.
- [ ] Choose the tech stack and set up the multi-tenant foundation.
