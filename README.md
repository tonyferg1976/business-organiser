# Business Command Centre

A platform that lets a business owner manage, assess and monitor every part of their business from one place, designed to become a multi-tenant SaaS product. *(Working name.)*

## What's in this repository

| Path | What it is |
| --- | --- |
| [`docs/product-plan.md`](docs/product-plan.md) | The product plan: vision, users, the 16 modules, Business Health Score, integrations, SaaS architecture, pricing, roadmap, risks and open questions |
| [`prototype/index.html`](prototype/index.html) | A clickable front-end prototype with five screens and sample data |

## Viewing the prototype

The prototype is a single HTML file with no build step and no dependencies apart from Google Fonts.

- **On your computer:** download or clone the repo and open `prototype/index.html` in any browser.
- **Online with GitHub Pages:** in the repo go to **Settings → Pages**, set the source to **Deploy from a branch**, choose `main` and `/ (root)`, then save. After a minute the prototype is at [tonyferg1976.github.io/business-organiser/prototype/](https://tonyferg1976.github.io/business-organiser/prototype/).

### Screens

1. **Dashboard:** Business Health Score, cash position and forecast, headline KPIs, today's alerts (click to turn one into a task), health by area and upcoming deadlines.
2. **Finance and cash:** 13-week cash forecast with three what-if scenarios, P&L against budget, debtors ageing.
3. **Customers and sales:** pipeline by stage, top customers and concentration risk, retention, NPS and cost per lead.
4. **Compliance and risk:** a filterable compliance register and a risk register.
5. **Assistant:** suggested questions return sample answers; typed questions get a placeholder reply.

All figures are invented sample data for a fictional business, "Ridgeline Electrical". Nothing is connected to real accounts.

## Status

Concept and planning stage. The open questions and next steps are at the end of the [product plan](docs/product-plan.md#risks-open-questions-and-next-steps).
