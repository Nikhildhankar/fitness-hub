# Fitness Hub

## What This Is

Fitness Hub is a free, responsive website (installable PWA) for injury-aware training. When users log an injury or pain area, the app automatically skips or modifies risky exercises, prescribes clinician-reviewed physio rehab and stretching protocols, provides an AI coach that operates strictly within validated safety rules, and tracks weekly weight and private photo check-ins to show real progress. Nutrition tracking is permanently out of scope.

## Core Value

Injury-aware training: ensuring training continues safely around injuries through automated skip/modify exercise rules, reviewed rehab protocols, and privacy-first progress tracking without any clinical improvisation.

## Requirements

### Validated

(None yet — ship to validate)

### Active

<!-- R1: Foundation, Workout, Injury Log -->
- [ ] A1: Email sign-up, verification, login, password reset, and optional TOTP 2FA
- [ ] A2: Consent ledger storing health data, AI use, media upload, and reminders with version and withdrawal
- [ ] A3: Age gate collecting date of birth and blocking under-18 accounts
- [ ] A4: Export (JSON + CSV + photos zip) and account deletion with 30-day purge
- [ ] A5: Accessibility (WCAG 2.2 AA) and i18n translation framework
- [ ] A6: Installable PWA with offline planning and fast session logging
- [ ] A7: User-controlled workout and check-in reminders with quiet hours
- [ ] W1: Exercise library with name/alias search, filters (muscle, equipment, difficulty, pattern, home/gym), p95 < 300 ms
- [ ] W2: Exercise detail with steps, muscles, 3+ mistakes, alternatives, and media assets
- [ ] W3: Custom exercises marked unverified and excluded from AI and substitution
- [ ] W4: Workout builder with warm-up, main, cool-down sections, drag/keyboard reordering, and weekly schedule
- [ ] W5: Deterministic time-box workout generator respecting active injury restrictions
- [ ] W6: Substitution engine with ranked alternatives based on movement patterns and injury rules
- [ ] W7: Fast session logging (< 8s per set), previous values prefilled, rest timer, plate calculator, and offline sync with zero duplicate sets
- [ ] W8: Progress tracking, personal records (weight, reps, estimated 1RM, volume), and consistency metrics
- [ ] W9: Pain button in every session pausing timer, assessing pain, and logging safety events
- [ ] W10: CSV history import with preview and error reporting; Healthy-mindset mode hiding weight/measurements
- [ ] W11: Smart warm-up and cool-down generator based on muscles trained and injury rules
- [ ] W12: Program library with multi-week schedules, equipment tags, and editable personal copies
- [ ] W13: Exercise form cue cards and tempo guides
- [ ] I1: Injury log (area, side, onset, cause, severity 0-10, clinician diagnosis switch, status, timeline) in under 2 minutes
- [ ] I2: Exercise tagging (body regions loaded and stress tags) across library
- [ ] I3: Skip and modify rules engine (`classify()`) returning block, modify, warn, or allow
- [ ] I4: Injury lifecycle with weekly status prompts, 4-week stale check, and 8-week resolved prevention window
- [ ] H1: Health profile for optional self-reported and clinician-confirmed conditions/surgeries
- [ ] H2: Restriction rules applied across library, builder, generator, and substitution
- [ ] P1: Weekly check-in (optional weight, measurements, energy, pain, injury status) in under 90 seconds
- [ ] P2: Photo capture (front, side, back) with pose guides, device-side crop and blur
- [ ] P3: Private photo storage, AES-256 encryption, signed expiring links (<10m), server-side EXIF stripping, and hard delete
- [ ] P4: Photo timeline and comparison (side-by-side, slider, alignment overlay)
- [ ] P6: Mindset mode controls (photos and weight off by default, numbers hidden)

<!-- R2: Injury-Aware AI Coach -->
- [ ] C1: Fixed AI pipeline (understand -> rules check -> retrieve -> compose -> user review) with draft table
- [ ] C2: Pre-LLM deterministic safety router for red flags, self-harm, and eating disorders
- [ ] C3: Per-source context consent switches with Coach Context transparency page
- [ ] C4: Explainability showing data used, rule version, and change option for every recommendation
- [ ] C5: Read-only AI tool permissions preventing edits to injuries, rules, profile, or consents
- [ ] C6: Daily per-user AI quotas and global monthly budget cap
- [ ] C7: Weekly review summarizing consistency, strength, and recovery with one suggested adjustment
- [ ] C8: Conversation hygiene, stripping identifiers, 30-day retention unless saved, user deletion
- [ ] C9: Evaluation harness in CI with 100+ cases and 100% must-block pass rate
- [ ] C10: Progressive overload suggestions capped by safe increase limits (5-10%)
- [ ] C11: Missed-week rescheduler providing 2 balanced options without back-to-back hard days
- [ ] C12: Out-of-scope policy refusing diets, meal plans, and supplements with static referrals
- [ ] P5: "Is it working?" summary page with objective 7-day trend statements (no body judgement)

<!-- R3: Physio Rehab & Recovery -->
- [ ] I6: Phased rehab programs (protect, mobilise, strengthen, return) for 4 launch areas with signed clinician review
- [ ] I7: Phase advancement state machine requiring all criteria met and user confirmation (no auto-advance)
- [ ] I8: Daily stretching and mobility sequences for injured areas and linked joints
- [ ] I9: Prehab blocks automatically inserted into sessions loading injured areas
- [ ] I10: One-tap Flare-up plan stepping back one phase, halving volume, and logging suspected triggers
- [ ] I11: AI rehab assistant restricted strictly to protocol variants and phase ranges
- [ ] H3: Three care pathways (general fitness, condition-aware, red flag with urgent-care guidance)
- [ ] H4: Pain check-in before/after sessions routing worsening pain to safety pathway
- [ ] H5: Symptom log tracking pain, function, and tolerance trends (disclaiming diagnosis)
- [ ] H6: Strict rehab metadata and review requirements (reviewer, source, date)
- [ ] H7: Clinician-entered protocol support with protected prescriptions
- [ ] H8: "Share with my physio" on-demand PDF with expiring link
- [ ] H9: Content review expiry job hiding content unreviewed after 24 months
- [ ] H10: Return-to-training ladder with user/clinician confirmed stages
- [ ] H11: Mobility flows with restriction filtering and contraindication notices

### Out of Scope

- **Nutrition features**: Calorie/macro counting, meal plans, recipes, food logs, diet suggestions — permanently excluded to maintain clinical and safety focus.
- **Clinical diagnosis & AI-invented rehab**: The AI never invents exercises or sets clinical doses; only licensed physiotherapist-reviewed protocols are used.
- **Post-surgery generic programs authored by app**: Replaced by user/clinician-entered protocol tracking to prevent surgical complications.
- **AI physique analysis**: No body fat estimation, body shape scoring, or aesthetic judgement from photos.
- **Native mobile apps**: Website / PWA first; responsive mobile-first architecture from 360px.
- **Social feed / public photo sharing**: Photos and check-ins are strictly private to protect user privacy.
- **Under-18 accounts**: Blocked in v1 to comply with parental consent regulations (DPDP Act).

## Context

- Specification pack includes OpenAPI 3.1 contract (`api/openapi.yaml`, 150 operations) and PostgreSQL 16 schema (`db/schema.sql`, 45 tables).
- Comprehensive threat model and binding security controls defined in `docs/SECURITY.md` (S-10 to S-88).
- Author PRD (`docs/ORIGINAL_PRD.md`) outlines 28 architectural and clinical loopholes with explicit fixes.
- Clinical review workflows and safety vocabularies governed by `docs/SAFETY_RULES.md`.

## Constraints

- **Stack**: React, TypeScript, Vite, Tailwind CSS (PWA) on frontend; Node.js, Express, TypeScript on backend; PostgreSQL 16 with RLS; Kysely query builder; Zod validation; Vitest/Supertest/Playwright.
- **Security**: Mandatory `docs/SECURITY.md` controls. Server-side sessions with `__Host-` cookies, per-request transaction setting `SET LOCAL app.user_id`, envelope encryption (AES-256-GCM) for sensitive health columns, private S3 storage with presigned single-object URLs.
- **Clinical Content**: Zero clinical authoring by AI. All rehab protocols and injury rules require named reviewer, credential, source, and review date.
- **Performance & Reliability**: LCP < 2.5s over 4G; API p95 < 400ms reads, < 800ms writes; offline session logging in IndexedDB with replay queue and idempotency keys (`Idempotency-Key`).
- **Cost Guardrails**: Hard monthly budget ceiling and per-user daily quotas for LLM queries; app fully usable without AI.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Pure rules engine in `packages/rules` | Pure logic with no I/O, DB, or clock access enables deterministic testing and identical reuse in frontend/backend | — Pending |
| Envelope encryption for health fields | Per-user AES-256-GCM encryption protects sensitive injury and coach data against DB dump leaks | — Pending |
| Presigned upload + server-side sanitize | Decouples media transfer while guaranteeing EXIF/GPS stripping via `sharp` and magic-byte checks | — Pending |
| Exclusion of nutrition | Prevents scope bloat and regulatory exposure, focusing resources on the unique injury-aware value proposition | — Pending |
| PWA with IndexedDB queue | Enables uninterrupted gym logging during poor connectivity with idempotent sync | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-10-25 after initialization*
