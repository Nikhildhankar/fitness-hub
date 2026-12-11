# Fitness Hub: build spec pack for Google Antigravity

A free fitness website (PWA) that is injury-aware: deterministic injury log, skip/modify engine, phased physio rehab and stretching, fast offline session tracking, and private weekly weight and photo check-ins. No AI/LLM components. No nutrition.

## What is in here

| Path                   | Purpose                                                                      |
| ---------------------- | ---------------------------------------------------------------------------- |
| `AGENTS.md`            | Root instructions the agent reads first                                      |
| `.agents/rules/`       | Always-on rules: project, security, safety, API/DB (each under 12,000 chars) |
| `docs/PRD.md`          | Requirements, algorithms, releases, metrics, risks                           |
| `docs/SECURITY.md`     | Threat model, controls S-10 to S-88, release gate                            |
| `docs/SAFETY_RULES.md` | Rule/protocol formats and the physio content workflow                        |
| `docs/TASKS.md`        | Milestones M0 to M15 with exit checks                                        |
| `api/openapi.yaml`     | OpenAPI 3.1 contract: 150 operations                                         |
| `db/schema.sql`        | PostgreSQL 16 schema: 45 tables, RLS, roles                                  |

## Read order

AGENTS.md, then PRD.md, SECURITY.md, SAFETY_RULES.md, openapi.yaml, schema.sql, TASKS.md.

## How to use in Antigravity

1. Create a folder, copy this pack in, open it as a workspace.
2. Rules in `.agents/rules/` and `AGENTS.md` load automatically.
3. Start the agent on one milestone at a time (below). Review its plan and diffs before moving on.

## Kickoff prompt

> Read AGENTS.md and everything in docs/, api/openapi.yaml and db/schema.sql. Execute milestone M0 from docs/TASKS.md only. Follow the exit checks. Do not write clinical content; leave REVIEWER placeholders. Stop and summarise when M0's exit checks pass.

Then repeat for M1, M2 and so on.

## Must know before shipping

- A licensed physiotherapist must author and review all injury rules, rehab protocols and red-flag text. The agent builds the engine only.
- Legal items (India DPDP Act 2023, medical-device status, health data privacy and wording) need counsel.
- `schema.sql` and `openapi.yaml` were syntax-validated only. Run them against a real Postgres 16 in M0/M1.
