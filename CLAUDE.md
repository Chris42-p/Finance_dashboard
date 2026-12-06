# CLAUDE.md

Guide for any coding agent working in this repo. Read this, then `tickets.md`.

## What this is

A personal finance dashboard: index/ETF research, a portfolio (stocks, budget,
credit card statements), house planning, and real estate research with GIS
proximity (parks, schools, food). The behaviour reference is the claude.ai
artifact **Finance Dashboard** (https://claude.ai/artifact/WVtRRtANecdRGVnaJM6cbg).
Treat it as the spec for features and formulas, not as code to copy.

## How we work

The owner leads the implementation and the design. The owner decides the
objects, interfaces and where they go, and gives directions like "add these
interfaces here". Claude implements exactly that piece, then stops. Claude also
reviews, flags bugs and security issues, and answers AWS / SDK questions.
Don't scaffold whole features or invent objects the owner hasn't asked for. If
something is missing or unclear, ask.

## Stack (decided)

| Part | Choice | Where |
|---|---|---|
| Frontend | React + TypeScript + Vite, axios, TanStack Query, MUI, date-fns, Recharts, Leaflet | `frontend/` |
| API container | Node 22 + TypeScript + Fastify (routing, middleware, auth) | `backend/api/` |
| Scraper container | Python 3.12, httpx, BeautifulSoup, pydantic (fetch + cleaning layer) | `backend/scraper/` |
| Database | PostgreSQL 16 + PostGIS. Local: container. AWS: RDS, never a container | `backend/db/` |
| Auth | Amazon Cognito (JWT checked in the API) | `backend/api/src/auth.ts` |
| Infra | Terraform, in this repo | `infra/terraform/` |
| AWS region | `ca-central-1` (Canadian user data stays in Canada) | |

The prototype's tickets recommended CDK. We use **Terraform** instead (decision
by the owner, 2026-12-06).

## Layout

```
frontend/            React app (built to static files, served by S3 + CloudFront)
backend/api/         Fastify API container
backend/scraper/     Scraper + cleaning container (runs on a schedule, then exits)
backend/db/          SQL migrations (PostGIS), applied by `npm run migrate` in api
infra/terraform/     bootstrap/ (state bucket), modules/, envs/dev, envs/prod
docker-compose.yml   Local stack: db, api, scraper, frontend
```

## Commands

```
docker compose up --build            # whole stack, http://localhost:5173
docker compose run --rm scraper      # one scraper run
cd frontend && npm run dev           # frontend only
cd backend/api && npm run dev        # api only (needs db)
cd infra/terraform/envs/dev && terraform init && terraform plan
```

## Rules (non-negotiable)

1. **Data honesty.** Fake means sample, simulated, placeholder, demo or guessed.
   Fake values are shown in **purple** (`--fake` token) **with a text label**
   ("sample", "estimate"). Use the `<Fake>` component. Unknown values render as
   "Unknown" or "No data", never as a plausible number. Every value the API
   returns that could be fake carries `provenance: live | fake | guess | unknown`.
   Fake data lives only in `*.fake.ts`, `fixtures/` or `seed/` and never ships
   in a production build.
2. **Don't make data up.** If a figure, rule, or price is not known from a cited
   source, say so. Tax, mortgage-insurance and stress-test rules must cite an
   official source and date before being coded.
3. **Scraping.** Only sources listed in `backend/scraper/scraper/sources.py`
   with `allowed=True`, and only after their terms and robots.txt were checked
   and the date recorded there. Prefer official APIs and issuer downloads.
   Known no: SEDAR+ (terms bar automated access), Google News RSS for commercial
   use. Send a clear User-Agent with no personal details.
4. **PII.** Never store card or account numbers. Card statements keep only date,
   merchant, category, amount. Logs never contain amounts, merchants, holdings
   or file contents.
5. **Secrets.** None in code or git. Locally: `.env` (git-ignored). AWS: Secrets
   Manager, injected into the task. AWS SDK calls use the default credential
   chain (SSO profile locally, task role in ECS). Never pass access keys in code.
6. **Per-user isolation.** Every user-owned table has `user_id` and a row-level
   security policy. API queries run inside `withUser()`, which sets
   `app.user_id` for the transaction.
7. **Money** is `numeric(14,2)` in SQL and integer cents or decimal strings in
   TypeScript. Never float math for stored money.
8. **Infra changes go through Terraform.** No console edits.
9. **SOC 2.** Controls are mapped in `docs/compliance.md` (TSC / COSO / ISO
   27002:2022). A change that adds, weakens or removes a control updates that
   file in the same PR.

## Domain rules (from the prototype, keep these formulas)

- Effective yield = distribution yield − MER.
- Monthly dividend estimate = shares × (yield% / 100 × price) / 12. Label it an
  estimate; production uses actual distributions (shares held on ex-date × amount).
- Canadian mortgage: i = (1 + rate/200)^(1/6) − 1 (semi-annual compounding),
  payment = L·i / (1 − (1+i)^−n), n = years × 12.
  Reference test: $640,000 at 4.5% over 25 years = **$3,542.23**/month.
- Compound rate between first and last full years:
  $5,235.21 (2020) → $6,006.26 (2025) = **2.79%**/yr. Fewer than two full years
  → "Not enough history".
- Rental: effective rent = rent × (1 − vacancy%); NOI = (effective rent − tax −
  insurance − repairs) × 12; cap rate = NOI / price; cash flow = NOI/12 −
  mortgage; cash on cash = cash flow × 12 / down payment; 1% rule = rent / price.
- Parking garage income = spaces × rate per space × occupancy%.
- Card statements: skip rows matching payment / thank you / autopay / pre-auth;
  detect the purchase sign per file; refunds reduce spending; dedup key is
  `date|merchant|amount|nth`.
- Not financial, tax or lending advice: say so wherever a signal or estimate
  is shown.
