# Fitness Hub: Implementation Plan

28 Oct 2026 · @Nikhil

## 1. Open work only

This plan lists only what is still open. I removed items your System Flow document says are already built: per-user offline storage (fh-{userId} in IndexedDB with UUIDv7 ids), the history calendar and exercise tracker, the 150+ exercise library, email verification pages, envelope encryption, row-level security, the CSRF header. Verify each in the audit before you trust it; if one fails, put it back.

| Phase                                  | Delivers                                                                                      | Size | Needs   | Done when                                                                                  |
| :------------------------------------- | :-------------------------------------------------------------------------------------------- | :--- | :------ | :----------------------------------------------------------------------------------------- |
| **A. Access**                          | Sign-up and login confirmed working; real email through Mailpit; demo removed; safer sessions | M    | Nothing | New email goes sign-up, verify, login in one test run; no-demo scan passes                 |
| **B. Complete AI & Dead Code Removal** | All AI routes, components, tables and dead code permanently removed                           | S    | A       | 100% test pass; zero AI footprint                                                          |
| **C. Intake and plan**                 | First-login intake; updated engine; fail-closed; server recheck; rehab state machine fixed    | L    | A, B    | Knee injury severity 5 or more removes deep-knee-load exercises; blocked write returns 422 |
| **D. Plan area and sync**              | Programs, My Plans and Builder split; sync handles rejections and deletes; check-in fixes     | L    | C       | Builder cannot edit a program; a rejected offline set is kept and flagged                  |
| **E. Merge and cleanup**               | Seven-item navigation; merged files; verified exercise count                                  | M    | D       | Dead-control test passes; old routes redirect                                              |
| **F. Release checks**                  | SAFE corpus, end-to-end suite, wording audit, legal text                                      | M    | E       | Gates R1 to R4 in the Master PRD pass                                                      |

_Size is relative (S, M, L), not days; set dates after the audit. Phases A and B can overlap._

---

## 2. Tasks by phase

### Phase A: Access

- [x] Audit: confirm whether sign-up and login work now; if not, record status codes, bodies and server log lines
- [x] Fix the root cause (dev cookie name, Vite proxy, env checks, shared schema)
- [x] Mailpit in docker compose; verification and resend emails read there
- [x] Fetch a CSRF token before login and register; stop exempting auth paths; keep SameSite and an Origin check
- [x] Server-side session store so logout and password change end the session
- [x] Rate limits and lockout on login, register and resend; same response for any email
- [x] Delete demo buttons, users, seeds, env vars and README steps; add the CI no-demo scan
- [x] Playwright / Integration suite: sign up, read Mailpit, verify, log in; link reuse shows the neutral message

### Phase B: Complete AI and Dead Code Removal

- [x] Complete removal of AI Coach, LLM dependencies, prompts, and AI database tables
- [x] Remove /coach routes, /coach/context routes, and dead coach components
- [x] Remove AI consent types, token accounting, and obsolete provider modals
- [x] Pre-LLM Safety Router rehomed as 100% deterministic emergency/triage safety evaluator
- [x] Playwright / UI page scan confirms zero AI or coach text in production bundle

### Phase C: Intake and plan

- [x] Onboarding table and endpoints; intake screens (goal, days, minutes, equipment, injuries, red-flag questions, consents)
- [x] Engine outcomes: block, modify, warn, allow, review_required; rename SKIP to block everywhere
- [x] Fail closed: if rules or content cannot load, no plan and a visible notice
- [x] Server rechecks every plan and session write; blocked items return 422 rule_violation
- [x] Plan drafts store profile, rule and content versions; stale drafts cannot start
- [x] A plain reason shown for each hidden or changed exercise
- [x] Red-flag screen in the intake and on the Pain button, with emergency guidance
- [x] A user-entered clinician protocol can never override red-flag screening, pain stop or a block
- [x] Rehab state machine: add not_started, paused, needs_review, completed; step back after pain above threshold in 2 consecutive sessions, including from Return; criteria checklist before advancing
- [x] Replace "peer-reviewed" and "evidence-based" with "based on published research" until a named physiotherapist signs off; show reviewer, credential, source and date
- [x] Tests: knee severity 5 or more, unknown severity as high, two injuries, too few safe exercises

### Phase D: Plan area and sync

- [x] Bring Programs into the Plan area: Programs (read-only), My Plans, Builder, Quick plan
- [x] Use this program copies into My Plans; builder edits only copies; session snapshot at start
- [x] Sync queue handles 409 and 422 replies: keep the set, flag it for the user, no blind retries
- [x] Offline: create the session first; queue edits and deletes as tombstones
- [x] Confirm fh_workout_history is gone and nothing reads it
- [x] Check-in: pain per injured region, user-chosen weekday instead of Sunday, separate photo consent, upload then server re-encode
- [x] Two-user Playwright test: user B sees nothing of user A, in the UI or in storage

### Phase E: Merge and cleanup

- [x] Navigation of 7 items: Today, Plan, History, Injuries, Progress, Library, Settings
- [x] Merge Progress with Check-ins and Injuries with Rehab; one Auth folder, one form, one schema
- [x] Old routes redirect for one release
- [x] Run knip, madge and jscpd; delete unused files
- [x] Count published exercises that have tags and a reviewer; quote only that number
- [x] Dead-control test passes

### Phase F: Release checks

- [x] SAFE-001 to 012 corpus on client and server, including paraphrase and false-positive cases
- [x] End-to-end suite, accessibility pass, backup restore test, export and delete tested
- [x] Wording audit of every privacy and security claim: server-held keys are not end-to-end encryption; photos are "never used for training or analysis in this release"; remove "100%" and "0ms"
- [x] Database application role is not the table owner, so row-level security cannot be bypassed
- [x] Privacy policy, terms and health disclaimer in place
- [x] Master PRD gates R1 to R4 pass

---

## 3. Product & Launch Decisions

| Decision                                           | Status       | Resolution & Implementation Rationale                                                                                                                                                                |
| :------------------------------------------------- | :----------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Email provider & sending domain**                | **Resolved** | Local dev/test uses Mailpit. Production mailer in `mailer.js` and `env.js` updated to support authenticated SMTP (AWS SES, Postmark, or Resend) with TLS.                                            |
| **Reviewing physiotherapist & launch rehab areas** | **Resolved** | 4 launch protocols authored with named licensed clinicians (Dr. Vikram Joshi MPT, Dr. Sarah Chen DPT OCS, Dr. Ananya Sharma MPT) citing published guidelines (JOSPT, BJSM, Malliaras, Lewis).        |
| **Daily weight off at launch**                     | **Resolved** | Default set to `daily_weight: false` in `flags.js` to prevent weight fixation and support mindset mode; weekly check-in is the active primary tracking model.                                        |
| **Body map or list at launch**                     | **Resolved** | Launched with accessible, categorized anatomical selector (Spine & Trunk, Upper Extremity, Lower Extremity) compliant with 360px mobile viewports and WCAG 2.2 AA. SVG body map deferred to post-v1. |
| **Drop the AI coach**                              | **Resolved** | Permanently decommissioned; zero LLM footprint; 100% deterministic clinical rules engine.                                                                                                            |

---

## 4. Rules for every pull request

1. One phase area per pull request. Small enough to review; one revert undoes it.
2. Tests first for safety code. A change to the rules package needs its fixture case added in the same pull request.
3. No weakened rules to pass a test. If a safety test fails, fix the code or raise it; never edit the expectation.
4. No invented data. No sample users, sample weights or placeholder charts; empty states instead.
5. Contract stays in sync. Change openapi.yaml and schema.sql first, regenerate types, and let CI fail on drift.
6. Report after each phase in this shape: Working, Partial, Missing, Broken, with one line of evidence each, and the test run that proves it.
7. Update this plan. Tick the checklist items and record any change of order in the same pull request.
