# tickets.md

Status: `todo`, `doing`, `blocked`, `done`. Work top to bottom inside a priority.

The prototype artifact's Admin tab holds the full feature backlog (IDX-001 to
IDX-144, use **Copy TICKETS.md** there). This file holds the build tickets for
the stack in `CLAUDE.md`. Where an FD ticket replaces an IDX ticket, it says so.

## Foundation (P0)

### FD-001 Repo scaffold · doing
- [x] README, CLAUDE.md, docker-compose, `backend/api`, `backend/scraper`, `backend/db`
- [ ] `frontend/` (FD-040) and `infra/terraform/` (FD-036), owner writes these
- [x] `.env.example`, `.gitignore` (no secrets, no state files)
- [ ] `git init` and first commit (owner)
- [ ] Copy the prototype HTML into `prototype/index.html`, never edited

### FD-002 Toolchain installed and first local run · todo
Docker, Node 22, Python 3.12, Terraform >= 1.10, AWS CLI v2 are not installed on
this machine yet.
- [ ] `docker compose up --build` serves the frontend and `/health` returns ok
- [ ] `npm run typecheck` passes in `frontend/` and `backend/api/`
- [ ] `terraform validate` passes in `infra/terraform/envs/dev`

### FD-003 Architecture decision records · todo (replaces IDX-001)
- [ ] `docs/adr/` records: Terraform over CDK, Fastify (TS) API, Python scraper,
      RDS PostGIS, Cognito, ECS Fargate, `ca-central-1`
- [ ] Which compliance framework "GRC compliant" means (see FD-030)

### FD-004 Database schema v1 · doing (replaces IDX-010)
- [x] `001_init.sql`: PostGIS, funds, prices/distributions with provenance,
      POIs and properties with `geography(Point)`, ingest runs, RLS on user tables
- [ ] Remaining user tables from IDX-010 (budget, card transactions, lots...)
- [ ] Migration test: up on an empty DB in CI

### FD-005 Fake-data standard in code · doing (replaces IDX-005)
- [ ] `--fake` purple token and `<Fake>` component with a text label (frontend, FD-040)
- [x] `provenance` column on every market-data table
- [ ] Lint rule: production code cannot import `*.fake.ts` / `fixtures/`
- [ ] CI check that the production bundle has no fake data

## API container (P0)

### FD-010 API skeleton · doing (replaces IDX-011)
- [x] Fastify, helmet, CORS allowlist, rate limit, request ids, `/health`, `/ready`
- [x] Cognito JWT check; dev header auth refused in production
- [x] `withUser()` sets `app.user_id` for RLS
- [ ] **RLS gap:** the API connects as the table owner (locally a superuser),
      and owners/superusers bypass RLS. Create an `app_api` role with no
      ownership and only the grants it needs, and connect as that
- [ ] Commit `package-lock.json` and use `npm ci` in the Dockerfile
- [ ] zod schemas → OpenAPI, consistent error format
- [ ] Integration tests against a real Postgres

### FD-011 Proximity endpoint · todo
`GET /properties/:id/nearby?kind=park|school|food&radius_m=1000` using `ST_DWithin`.
- [ ] Returns name, kind, distance in metres, source and licence of the POI
- [ ] Indexed (GiST) and under 100 ms for 10k POIs locally

## Scraper container (P0)

### FD-020 Source review before any scraping · todo (replaces IDX-030, IDX-133)
- [ ] For each source in `sources.py`: terms URL, robots.txt result, date
      checked, `allowed` flag. Nothing runs with `allowed=False`
- [ ] Market data: decide issuer downloads vs a licensed API
- [ ] POIs: OpenStreetMap (ODbL: attribution, share-alike on the database) and
      municipal open data; record each licence

### FD-021 Cleaning layer · doing
- [x] pydantic models reject bad types, negative prices, future dates,
      yields out of range; rows without source/as_of are refused
- [ ] Duplicate detection against the DB, unit normalisation (%, cents)
- [ ] Price jumps over a threshold held for review (IDX-035)
- [ ] Tests with fixture files only

### FD-022 First real ingest: one fund's distributions · todo
- [ ] From an allowed issuer source, end to end into `fund_distributions`

## AWS / Terraform (P0)

### FD-030 Compliance target: SOC 2 · doing
Decided 2026-12-06: SOC 2 (AICPA Trust Services Criteria; Security is required,
pick any of Availability, Confidentiality, Processing Integrity, Privacy).
Hardening standards used to meet it: CIS Benchmarks + AWS FSBP for infra,
OWASP ASVS for the app. A CPA firm issues the actual SOC 2 report.
- [ ] Choose which Trust Services Criteria are in scope, and Type I or Type II
- [x] `docs/compliance.md` draft: TSC → COSO principle → ISO 27002:2022 → implementation → evidence
- [ ] Owner review; validate against the AICPA TSC-to-ISO mapping; add control owners
- [ ] AWS SOC 2 report from AWS Artifact; record CSOCs and CUECs
- [ ] Policies (access, change management, incident response, vendor, risk)

### FD-036 Terraform modules · todo, owner leads
Suggested layout (nothing written yet): `infra/terraform/bootstrap`,
`modules/{network,database,ecr,api_service,scraper_job,frontend_site,security_baseline}`,
`envs/{dev,prod}`. Region `ca-central-1`, `default_tags` on the provider.
- [ ] network: VPC, 2 AZs, private subnets, NAT (single in dev), S3 gateway endpoint, flow logs
- [ ] database: RDS PostgreSQL 16, KMS, `manage_master_user_password`, `rds.force_ssl=1`, backups
- [ ] api_service: ECS Fargate + ALB + WAF, autoscaling on CPU and request count, task role
- [ ] scraper_job: task definition + EventBridge Scheduler, Fargate Spot
- [ ] frontend_site: private S3 + CloudFront with OAC and security headers
- [ ] security_baseline: CloudTrail, Config, GuardDuty, Security Hub (FSBP + CIS), Budgets

### FD-031 Terraform state bootstrap · todo
- [ ] `infra/terraform/bootstrap` applied once per account (S3 state, KMS,
      versioning, native S3 locking)

### FD-032 Dev environment apply · todo (replaces IDX-080)
- [ ] `envs/dev` plans clean and applies in an empty account
- [ ] `tfsec`/`checkov` pass with documented exceptions
- [ ] Monthly cost estimate written down before apply (NAT, ALB, RDS have
      fixed hourly charges even with no traffic)

### FD-033 Accounts and SSO · todo (replaces IDX-081)
- [ ] AWS Organizations: management, dev, prod; IAM Identity Center for people
- [ ] No IAM users with long-lived keys; CI uses GitHub OIDC (IDX-090)

### FD-034 Cognito user pool · todo (replaces IDX-020)
- [ ] Terraform module, MFA for admin group, app client for the SPA (PKCE)

### FD-035 Domain, TLS and WAF · todo (IDX-082)
- [ ] ACM cert, HTTPS listener only, CloudFront in front of the API

## Frontend (P0)

### FD-040 Frontend scaffold · todo, owner leads (replaces IDX-070)
`docker-compose.yml` already expects `frontend/` with `npm run dev` (Vite, port 5173)
and reads `VITE_API_URL`.
- [ ] `npm create vite@latest frontend -- --template react-ts`
- [ ] axios instance in `src/api/client.ts` (baseURL from `VITE_API_URL`,
      `X-Dev-User` header locally, Bearer token later), TanStack Query on top
- [ ] Router with the prototype's tabs; MUI theme; date-fns; Recharts; Leaflet
- [ ] Design tokens incl. `--fake` purple and a `<Fake label="sample">` component
- [ ] Port Real estate research first (it uses the new GIS backend)
- [ ] Sign-in with Cognito (Amplify Auth or oidc-client-ts)

## Later

Everything else in the prototype backlog (IDX-012 onward): portfolio lots,
dividends from actual distributions, CSV and card imports, budget, house
planner, rebalancing, index comparison, news, admin, launch.
