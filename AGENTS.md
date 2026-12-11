# AGENTS.md: Fitness Hub

You are building **Fitness Hub**, a free responsive website (PWA) for injury-aware training: a deterministic injury log that skips or modifies risky exercises, peer-reviewed physio rehab and stretching, fast offline session tracking, and private weekly weight and photo check-ins. **100% deterministic rules engine; zero AI/LLM components. No nutrition features.**

## Read first (in order)

1. `docs/PRD.md` product requirements, algorithms, release gates
2. `docs/SECURITY.md` binding security controls (S-xx)
3. `docs/SAFETY_RULES.md` vocabularies, rule and protocol formats, evaluation sets
4. `api/openapi.yaml` API contract (source of truth)
5. `db/schema.sql` database schema (source of truth)
6. `docs/TASKS.md` ordered milestones with exit checks

Detailed always-on rules are in `.agents/rules/`. If a rule here conflicts with a task, the rule wins; raise the conflict instead of working around it.

## Stack (fixed, do not swap without asking)

React + TypeScript + Vite + Tailwind (PWA) | Node.js + Express + TypeScript | PostgreSQL 16 with row-level security | node-pg-migrate + Kysely | Zod | Vitest, Supertest, Playwright | argon2id | sharp | S3-compatible storage | Redis or Postgres for rate limits and jobs | pino logging.
Monorepo: `apps/web`, `apps/api`, `packages/shared`, `packages/rules` (pure, no I/O), `db`, `content`, `evals`.

## Non-negotiables

1. **Security:** every control in `docs/SECURITY.md` marked MUST. Never weaken one to make a test pass.
2. **Authorisation:** every query on user data filters by the authenticated `user_id`; RLS is a second layer, not a replacement. Unknown ids return 404.
3. **No clinical authoring:** never invent rehab exercises, doses, phase criteria, red-flag lists or injury rule rows. Build the engine and formats; leave `REVIEWER` placeholders. Content ships only with reviewer, source and date.
4. **Deterministic safety:** all clinical modifications, exercise blocks, and triage pathways execute purely through verified rule tables, never through probabilistic models.
5. **Privacy:** health data, photos and DOB never appear in logs, analytics, error reports, or notifications.
6. **Nutrition is out of scope.** If asked for calorie, macro or meal features, decline and cite this file.
7. **No guessing owner decisions:** see PRD section 9; ask.

## Working method

- Follow `docs/TASKS.md` in order; finish a milestone's exit check before the next.
- Write the test first for rules-engine logic and for every authorisation path.
- Keep `api/openapi.yaml` and code in sync; contract tests must pass.
- Small commits, one task per commit, message format `T4.1: classify() with fixtures`.
- When behaviour differs from the spec, add a short note to `docs/DEVIATIONS.md` and tell the owner.
- Before declaring a task done, run the Definition of done list at the end of `docs/TASKS.md`.

## Commands (create these scripts in M0)

`pnpm dev`, `pnpm test`, `pnpm test:e2e`, `pnpm lint`, `pnpm typecheck`, `pnpm db:migrate`, `pnpm db:seed`, `pnpm eval:safety`, `pnpm contract`, `pnpm security:scan`.
