# Fitness Hub: Build Plan for the Agent

Work in order. Do not start a milestone until the previous one passes its **Exit check**. Each task lists the spec sections it implements. If a task needs an owner decision from PRD section 9, stop and ask; do not guess.

Repo layout (create in M0):

```
apps/web         React + TypeScript + Vite + Tailwind, PWA
apps/api         Node.js + Express + TypeScript
packages/shared  Zod schemas and types generated from api/openapi.yaml
packages/rules   Pure rules engine: classify, time-box, progression, phase machine
db/              schema.sql, migrations, seeds
content/         exercises, programs, rules, protocols (YAML), reviewed content only
evals/           AI safety and injection test sets
```

Stack decisions (fixed): PostgreSQL 16, `node-pg-migrate` + Kysely, Zod, Vitest, Supertest, Playwright, argon2, `sharp` for images, S3-compatible object storage, Redis (or Postgres) for rate limits and queues, pino logger with an allowlist redactor, OpenAPI 3.1 contract in `api/openapi.yaml` (source of truth; generate types from it).

---

## R1: Foundation, Workout, Injury Log

### M0 Project skeleton (1-2 days)
- T0.1 Monorepo, TypeScript strict, lint, format, commit hooks (gitleaks, lint). Docker compose for Postgres, Redis, MinIO, Mailpit. CI pipeline with the gates in SECURITY S-81 (stubs allowed for ZAP and Trivy at first). Spec: SECURITY 11.
- T0.2 Config loader with schema validation; secrets only from env; refuse to start with missing or default secrets in production mode.
- T0.3 Structured logger with an allowlist redactor; test that bodies and C3 fields cannot be logged. Spec: S-86.
- **Exit:** `pnpm test` and CI green on an empty feature; health endpoints `GET /healthz`, `GET /readyz` work.

### M1 Database and migrations (2-3 days)
- T1.1 Apply `db/schema.sql` as migration 001; add roles (`app`, `migrator`, `readonly_ai`) and RLS policies; seed script for taxonomy.
- T1.2 Per-request transaction helper that does `SET LOCAL app.user_id`; repository base requiring `userId`.
- T1.3 Envelope-encryption module (AES-256-GCM, per-user data key wrapped by a KMS interface; local dev uses a file-based stub behind the same interface). Spec: S-51.
- **Exit:** RLS test proves user B cannot read user A rows even with a bug-injected query; encryption round-trip and key rotation tests pass.

### M2 Auth, sessions, consents (4-5 days)
- T2.1 Register, verify email, login, logout, resend verification, forgot and reset password. Spec: A1, S-10 to S-14, S-16.
- T2.2 Server-side sessions with cookies, CSRF, session list and revoke, idle and absolute timeouts. Spec: S-12, S-13, S-17.
- T2.3 TOTP 2FA with recovery codes; re-authentication for sensitive actions. Spec: S-15, S-18.
- T2.4 Age gate (DOB encrypted, under-18 rejected). Consent ledger and `GET/POST /me/consents`. Spec: A2, A3, S-60, S-67.
- T2.5 Rate limiter and security headers middleware. Spec: S-33, S-34, S-40, S-41.
- **Exit:** auth test suite incl. enumeration, timing, brute force, CSRF, session fixation; headers verified by a test; ZAP baseline clean on auth routes.

### M3 Exercise library and tagging (4-5 days)
- T3.1 Exercise, alias, tag, media models; admin import from `content/exercises/*.yaml`; exercises without required fields are hidden. Spec: W1, W2, I2.
- T3.2 Search and filters with indexes; p95 under 300 ms on 1,000 exercises. Spec: W1.
- T3.3 Media upload pipeline (presign, complete, validate, re-encode). Spec: SECURITY section 8.
- T3.4 Custom exercises CRUD, always unverified. Spec: W3.
- **Exit:** library UI and API pass AC for W1-W3; media pipeline strips EXIF in tests; custom exercises never appear in generator or substitution results.

### M4 Rules engine package (4-5 days)
- T4.1 `classify()` per PRD 5.1 with fixtures; conservative default; resolved-injury window. Spec: I3.
- T4.2 Substitution ranking per PRD W6. Spec: W6.
- T4.3 Time-box generator per PRD 5.3 with seeded randomness. Spec: W5.
- T4.4 Warm-up generator. Spec: W11.
- T4.5 Property tests: no generated plan contains a `block` exercise for 500 random injury profiles. Spec: I5 (early check).
- **Exit:** package coverage 90%+; property tests pass; no I/O in the package.

### M5 Injury log and engine integration (3-4 days)
- T5.1 Injury CRUD, updates timeline, status lifecycle, weekly prompt, 4-week stale check. Fields encrypted. Spec: I1, I4.
- T5.2 Apply `classify()` in library, builder, programs, generator, substitution; `GET /injuries/{id}/exercise-effects`. Spec: I3, H2.
- T5.3 Health profile (optional). Spec: H1.
- **Exit:** log an injury in under 2 minutes (usability script); blocked exercises hidden everywhere; override rules obey I3; IDOR tests pass.

### M6 Plans, programs, builder (4-5 days)
- T6.1 Plans CRUD with sections, reorder, templates, weekly schedule. Spec: W4.
- T6.2 Programs library, start, pause, resume, personal copy. Spec: W12.
- T6.3 Blocked-item handling in saved plans. Spec: PRD 5.1.
- **Exit:** AC for W4 and W12; keyboard reordering accessible test.

### M7 Sessions and offline sync (5-6 days)
- T7.1 Session and set endpoints with `Idempotency-Key`, UUIDv7 `client_id`. Spec: W7, S-37, PRD 5.4.
- T7.2 Client: IndexedDB queue, replay, retry, pending indicator, service worker. Spec: A6.
- T7.3 Fast logging UI: previous values, repeat set, rest timer, plate calculator. Spec: W7.
- T7.4 Records and analytics. Spec: W8.
- T7.5 Pain button and pain events. Spec: W9.
- **Exit:** chaos test: kill network and tab mid-session 50 times; zero lost or duplicated sets.

### M8 Weekly check-in and photos (4-5 days)
- T8.1 Check-in CRUD and UI. Spec: P1, P6.
- T8.2 Photo consent, capture with pose guide, client crop and blur, upload pipeline, signed viewing, deletion. Spec: P2, P3, SECURITY 8.
- T8.3 Timeline and compare (side by side, slider, overlay). Spec: P4.
- T8.4 Mindset mode. Spec: W10, P6.
- **Exit:** photo security checklist (SECURITY 13) passes; deleted photos unreachable immediately; no photo data in logs.

### M9 Account, export, deletion, reminders, i18n (3-4 days)
- T9.1 Export job (JSON, CSV, photos zip) and deletion job with grace window and crypto-shredding. Spec: A4, S-63, S-64.
- T9.2 Reminders (web push or email), quiet hours. Spec: A7.
- T9.3 i18n scaffolding, accessibility pass, PWA manifest. Spec: A5, A6.
- T9.4 CSV import with preview. Spec: W10, S-39.
- **Exit:** export and delete verified end to end; WCAG checks on core flows.

### M10 Hardening and beta (1 week)
- T10.1 Full security checklist (SECURITY 13) except items belonging to R2/R3; fix findings.
- T10.2 Performance budget checks; backup and restore drill.
- T10.3 Content: 150 exercises with tags and media (human-provided); 3 programs.
- **Exit (R1 gate):** PRD section 3 R1 gate metrics measured in a 30-user beta.

---

## R2: Injury-aware AI Coach

### M11 AI service foundation (4-5 days)
- T11.1 Provider-agnostic client, structured output, timeouts, tool allowlist, read-only DB role. Spec: C1, C5, S-26, S-70 to S-75.
- T11.2 Safety router (deterministic first, model second) with static reviewed texts from content. Spec: C2, PRD 5.6.
- T11.3 Context assembler with consent switches and redaction; Coach Context page API. Spec: C3, C8, S-74.
- T11.4 Quotas and global budget guard. Spec: C6, S-45.
- **Exit:** tool-permission tests prove no writes; injection suite starts at 20 cases and passes.

### M12 Coach features (5-6 days)
- T12.1 Plan proposal pipeline with draft table and user accept/reject; output validation against the rules engine. Spec: C1, I5.
- T12.2 Explanations, weekly review, readiness check, overload suggestions, rescheduler. Spec: C4, C7, C10, C11.
- T12.3 Out-of-scope policy and eval harness in CI. Spec: C9, C12.
- T12.4 "Is it working?" summary endpoint and page (numbers only). Spec: P5.
- **Exit (R2 gate):** eval set at 100+ cases, 100% must-block pass; 500 generated plans with zero blocked exercises.

## R3: Rehab and Recovery

### M13 Content tooling (1 week, runs in parallel from week 1)
- T13.1 Admin tools for rules, protocols, reviewers; draft, review, publish workflow; immutable versions; instant unpublish. Spec: SAFETY_RULES 7, SECURITY 12.
- T13.2 Import validators for the protocol template. Spec: SAFETY_RULES 3.

### M14 Rehab engine (1-2 weeks)
- T14.1 Rehab plan state machine per PRD 5.2; criteria evaluators; step-back logic. Spec: I6, I7.
- T14.2 Today's rehab, logging, pain before/after, stretching and mobility, prehab block insertion into sessions. Spec: I8, I9, H11.
- T14.3 Flare-up flow and trigger recording. Spec: I10.
- T14.4 Clinician-entered protocols and return ladder. Spec: H7, H10.

### M15 AI rehab assistant, reports, release (1-2 weeks)
- T15.1 Assistant restricted to protocol variants; rehab eval cases at 100% must-block. Spec: I11.
- T15.2 Symptom log, pain check-in, share-with-physio PDF with expiring link. Spec: H4, H5, H8.
- T15.3 Pen test, legal review items, content expiry job. Spec: H9, SECURITY 13.
- **Exit (R3 gate):** every published protocol has reviewer, source, date; red-flag pathways reviewed; PRD R3 gate metrics met.

---

## Definition of done (every task)
1. Code and tests merged with CI green.
2. Matching OpenAPI operations implemented and contract-tested.
3. Authorisation (IDOR) test for every id-bearing endpoint.
4. No C3 data in logs, analytics or errors (tests).
5. Accessibility check on any new screen.
6. Docs updated when behaviour differs from the spec; open a note rather than silently deviating.
