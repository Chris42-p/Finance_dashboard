# Finance Dashboard

Personal finance dashboard: ETF research, portfolio and budget tracking, house
planning, and real estate research with proximity mapping (parks, schools,
food) on PostGIS. Built to run locally with Docker and deploy to AWS with
Terraform.

> Status: scaffold. Nothing here has been built or deployed yet. See `tickets.md`.

## Architecture

```
Browser ──► CloudFront ──► S3 (React static build)
   │
   └──────► WAF ─► ALB ─► ECS Fargate: api (autoscaled 1..N) ─► RDS PostgreSQL + PostGIS
                                                              ▲
EventBridge Scheduler ─► ECS Fargate: scraper (runs, exits) ──┘
Cognito (sign-in)   Secrets Manager   KMS   CloudTrail / Config / GuardDuty / Security Hub
```

- **frontend/** React + Vite. Thin-ish client: it fetches data with axios and
  caches it with TanStack Query, but pure calculations (mortgage, amortization,
  budget totals, what-if sliders) run in the browser. That costs nothing on AWS
  and feels instant.
- **backend/api/** Fastify. Routing, auth (Cognito JWT), validation (zod), rate
  limiting, security headers, per-user database isolation.
- **backend/scraper/** Python. Fetch from approved sources, then a cleaning
  layer validates every row (types, ranges, units, duplicates, provenance)
  before anything is written. Rejected rows are logged with a reason.
- **backend/db/** SQL migrations. PostGIS for points of interest and
  `ST_DWithin` distance queries.
- **infra/terraform/** Everything in AWS.

## Run locally

Needs Docker with Compose.

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:5173
- API health: http://localhost:3000/health
- Postgres: localhost:5432 (user/password in `.env`)

## Deploy to AWS (later)

Needs Terraform >= 1.10 and the AWS CLI signed in with `aws sso login`.

```bash
cd infra/terraform/bootstrap && terraform init && terraform apply   # once: state bucket
cd ../envs/dev && cp terraform.tfvars.example terraform.tfvars
terraform init -backend-config=backend.hcl && terraform plan
```

## Data honesty

Sample or guessed figures are shown in purple with a label. Unknown values say
"Unknown". See `CLAUDE.md`.
