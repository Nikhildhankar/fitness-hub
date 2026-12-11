# Fitness Hub: Product Requirements Document (build-ready)

Status: v1.0 for implementation. Audience: the engineering agent and the human owner.
Scope: a free, responsive website (installable PWA) for injury-aware training, reviewed physio rehab and stretching, and weekly progress tracking with encrypted photos. **100% deterministic rules engine; zero AI/LLM components. Nutrition is out of scope.**

Read order for the agent: `AGENTS.md` -> this file -> `docs/SECURITY.md` -> `docs/SAFETY_RULES.md` -> `api/openapi.yaml` -> `db/schema.sql` -> `docs/TASKS.md`.

---

## 1. Product summary

**One line.** Log your injuries; the app deterministically skips or modifies risky exercises, provides reviewed physio rehab and stretching for that area, and weekly weight and photo check-ins show whether it is working.

**Problem.** Training apps log sets but ignore the person: they keep suggesting exercises that aggravate old injuries, treat rehab as a separate world, and add unverified advice with no clinical safety checks.

**Principles (use these to settle any unclear decision).**

1. Safety beats convenience. When unsure, show the more conservative option.
2. The app never invents rehab. It delivers verified, reviewed clinical content only.
3. Every recommendation shows why and can be changed by the user.
4. The user's data is theirs: export and delete are first-class.
5. Core features work offline with zero external AI dependencies.

**Non-goals (do not build).**

- Nutrition tracking, calorie or macro targets, meal plans, food database, recipes.
- Generative AI coaching, conversational LLMs, unverified automated advice.
- Diagnosis of any kind. No machine-generated rehab exercises or doses.
- Post-surgery protocols written by the app. The user may enter their clinician's protocol; the app tracks and protects it.
- Automated assessment of body shape, body fat or attractiveness from photos.
- Native mobile apps, a social feed, public photo sharing, marketplace, wearables (v1).

## 2. Users

| Persona                           | Need                                                                                            |
| --------------------------------- | ----------------------------------------------------------------------------------------------- |
| Recovering lifter (primary)       | Keep training with an injury, avoid flare-ups, follow a rehab and stretching plan, see progress |
| Clinician-led user                | Enter their physio's or surgeon's protocol; have the app track it and protect the area          |
| Budget beginner (launch audience) | No-equipment programs, form cues, simple logging                                                |
| Gym regular                       | Fast set logging, previous values, progress graphs, custom exercises                            |
| Busy desk worker                  | Time-box workouts, mobility flows, guilt-free rescheduling                                      |

Under-18 users are blocked in v1.

## 3. Releases and gates

| Release                            | Scope                                                                                                                                                                                                                                                                                                                                 | Gate                                                                                                                              |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| R1 Foundation, Workout, Injury Log | Accounts, consents, age gate, library with body-region and stress tags, custom exercises, builder, programs, time-box generator, substitution, warm-up generator, offline session logging, records, injury log, skip/modify engine v1, pain button, weekly check-in, photo timeline, mindset mode, import/export, deletion, reminders | 30 beta users; 60% log 3+ sessions in 2 weeks; 50% complete 2 of first 3 check-ins; zero data-loss bugs; physio advisor signed on |
| R2 Rehab and Recovery              | Phased rehab programs (4 areas), stretching and mobility plans, prehab blocks, flare-up plan, pain check-in, symptom log, return ladder, clinician-entered protocols, clinical reports, physio PDF                                                                                                                                    | Every protocol has named reviewer and date; red-flag pathways clinician-reviewed; legal review done                               |
| R3 Advanced Tracking & Analytics   | Trigger tracker, plateau detector, progression caps, streak insights, CSV and media backup exports                                                                                                                                                                                                                                    | Usage-driven                                                                                                                      |

## 4. Functional requirements

R = release. AC = acceptance criteria. Every AC must have an automated test unless marked (manual).

### 4.1 Platform

| ID  | Requirement                                                  | AC                                                                                                                                                                      | R   |
| --- | ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| A1  | Email sign-up, verification, login, reset, optional TOTP 2FA | Unverified accounts cannot save health data; reset links expire in 30 min, single use                                                                                   | R1  |
| A2  | Consent ledger                                               | Each consent (health data, AI use, media upload, photos, reminders) stored with version and time; withdrawable in settings; withdrawal takes effect on the next request | R1  |
| A3  | Age gate                                                     | Date of birth required; under-18 sign-up blocked with a clear message                                                                                                   | R1  |
| A4  | Export and delete                                            | Export (JSON + CSV + photos zip) and deletion each take under 2 minutes of user effort; deletion purges live data within 30 days                                        | R1  |
| A5  | Accessibility and language                                   | WCAG 2.2 AA on core flows; all strings in translation files; Hindi by R2                                                                                                | R1  |
| A6  | Installable and offline                                      | PWA install; planning and session logging work offline                                                                                                                  | R1  |
| A7  | Reminders                                                    | Workout and weekly check-in reminders default off; per-day setting; quiet hours                                                                                         | R1  |

### 4.2 Workout

| ID  | Requirement                     | AC                                                                                                                                                                   | R   |
| --- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| W1  | Library search and filters      | Name and alias search; filters for muscle, equipment, difficulty, pattern, home/gym; combinable; p95 < 300 ms                                                        | R1  |
| W2  | Exercise detail                 | Steps, muscles, 3+ mistakes, alternatives, media, cue card; any missing field hides the exercise                                                                     | R1  |
| W3  | Custom exercises                | Create, edit, duplicate, delete; unlimited; media type and size limits; always `unverified`; never offered by AI or substitution                                     | R1  |
| W4  | Builder                         | Warm-up, main, cool-down sections; drag and keyboard reorder; sets, reps or time, rest, intensity; templates; weekly schedule                                        | R1  |
| W5  | Time-box generator              | Input minutes, place, equipment; session within 10% of the time; works without AI; passes injury rules                                                               | R1  |
| W6  | Substitution                    | Up to 5 ranked alternatives with reasons; never conflicts with an active injury rule                                                                                 | R1  |
| W7  | Fast session logging            | Previous values prefilled; repeat set; auto rest timer; plate calculator; no lost sets after refresh, crash or offline; sync within 30 s of reconnect, no duplicates | R1  |
| W8  | Progress and records            | PRs for weight, reps, estimated 1RM, volume; consistency view; identical results client and server                                                                   | R1  |
| W9  | Pain button                     | One tap in any session; pauses timer; 3 questions; stop, modify or see-a-clinician guidance; logged                                                                  | R1  |
| W10 | Import and mindset mode         | CSV import with preview and error report; mode hides weight and measurements and shows averages and ranges                                                           | R1  |
| W11 | Warm-up and cool-down generator | 3 to 8 min covering muscles trained; excludes blocked movements; skippable with a reminder on loaded sessions                                                        | R1  |
| W12 | Program library                 | Week-by-week schedule, equipment tags, progress bar; pause, resume, edit a personal copy                                                                             | R1  |
| W13 | Form cues and tempo             | Cue card and tempo for every library exercise; spoken cues optional, off by default                                                                                  | R1  |

### 4.3 Injuries and Rehab (core)

| ID  | Requirement                   | AC                                                                                                                                                                                                                                              | R   |
| --- | ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| I1  | Injury log                    | Create in under 2 min: body area, side, onset, cause, severity 0-10, optional diagnosis with clinician-confirmed switch, status (active, recovering, resolved); edit, delete, timeline                                                          | R1  |
| I2  | Exercise tagging              | Every exercise has at least one body region and one stress tag; untagged exercises hidden                                                                                                                                                       | R1  |
| I3  | Skip and modify engine        | Per active injury, each exercise classified `block`, `modify`, `warn` or `allow` (algorithm in 5.1); blocked hidden with reason; modify offers a variant; warn overridable with confirmation; block only changes via the injury record (logged) | R1  |
| I4  | Injury lifecycle              | Weekly status prompt; no update in 4 weeks triggers check-in; resolved injuries keep a lighter prevention rule for 8 weeks                                                                                                                      | R1  |
| I5  | Injury-aware generation       | Across 500 generated plans for test injury profiles, 0 contain a blocked exercise; every modified item shows reason                                                                                                                             | R2  |
| I6  | Phased rehab programs         | 3+ phases (protect, mobilise, strengthen) plus return; exercises with dose, stop rules, media, variants; unpublishable without reviewer, source, review date; 4 areas at launch                                                                 | R3  |
| I7  | Phase advancement             | Advance only when all criteria met and user confirms; clinician-entered stage overrides; pain above stop threshold in 2 sessions steps back one phase; default start is most conservative                                                       | R3  |
| I8  | Stretching and mobility plans | Daily 5-15 min sequences with holds and breathing cues for the area and linked joints; filtered by phase; lists who it is not for                                                                                                               | R3  |
| I9  | Prehab blocks                 | Sessions loading an injured area get a 5-10 min protocol block; user may shorten it and is told what is skipped                                                                                                                                 | R3  |
| I10 | Flare-up plan                 | Button in sessions and rehab; steps back one phase, halves default volume, shows rest guidance and care criteria, records suspected triggers; moving forward again requires criteria                                                            | R3  |
| I11 | Rehab progression engine      | Selects only variants marked in the protocol; refuses to allow exercises or doses outside ranges; names protocol and phase; red flags escalate                                                                                                  | R2  |
| I12 | Trigger tracker               | Patterns shown only after 3+ flare-ups; labelled as pattern, not cause                                                                                                                                                                          | R3  |
| H1  | Health profile                | Optional conditions, surgeries; each marked self-reported or clinician-confirmed                                                                                                                                                                | R1  |
| H2  | Restriction rules             | Clinician-confirmed block rules hide the exercise with reason; self-reported rules warn; applied in library, builder, substitution, generator                                                                                                   | R1  |
| H3  | Three pathways                | General fitness, condition-aware, red flag; red flag stops plan generation, shows urgent-care guidance, requires acknowledgement                                                                                                                | R2  |
| H4  | Pain check-in                 | Before and after sessions; worsening pain over 2 sessions lowers load or routes to the safety pathway                                                                                                                                           | R2  |
| H5  | Symptom log                   | Pain, function, tolerance trends; states it is not a diagnosis; no recovery percentage                                                                                                                                                          | R2  |
| H6  | Rehab metadata                | Purpose, region, prerequisites, contraindications, modifications, progression criteria, stop rules, source, reviewer, review date required to publish                                                                                           | R2  |
| H7  | Clinician-entered protocols   | User records name, date and exercises of their clinician's protocol; app stores and never edits the prescription                                                                                                                                | R2  |
| H8  | Share with my physio          | PDF of selected sessions, symptoms, routines; link expires; generated on demand                                                                                                                                                                 | R2  |
| H9  | Review expiry                 | Content more than 24 months past review is hidden until re-reviewed                                                                                                                                                                             | R2  |
| H10 | Return-to-training ladder     | Stages and criteria entered by user or clinician; next stage unlocks only on user confirmation; app never proposes criteria                                                                                                                     | R2  |
| H11 | Mobility flows                | 5-10 min flows with restriction filtering; stop rules and who it is not for                                                                                                                                                                     | R2  |

### 4.4 Progress and Photos

| ID  | Requirement               | AC                                                                                                                                                                                                                                        | R   |
| --- | ------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --- |
| P1  | Weekly check-in           | Optional weight, measurements, energy, pain, injury status; completes in under 90 s; skippable                                                                                                                                            | R1  |
| P2  | Photo capture             | Front, side, back with pose guide; camera or gallery; crop and blur on device before upload; camera permission only when used                                                                                                             | R1  |
| P3  | Photo storage and privacy | Separate consent; encrypted at rest; owner-only; signed links expire within 10 min; EXIF and location stripped server-side; no share links; no thumbnails in notifications; delete one, a week or all; purged from backups within 30 days | R1  |
| P4  | Timeline and compare      | Weeks list with notes; compare any two weeks side by side or slider; alignment overlay                                                                                                                                                    | R1  |
| P5  | Is it working?            | 7-day average weight, measurements, strength, consistency, pain in plain statements; says so if data is thin; zero automated judgement of photos                                                                                          | R2  |
| P6  | Mindset controls          | Photos and weight off by default; mindset mode hides numbers and prompts; pause check-ins without losing history                                                                                                                          | R1  |

## 5. Algorithms and state machines (normative)

### 5.1 Exercise classification (skip and modify engine)

Inputs: exercise `E` (with `body_regions[]`, `stress_tags[]`), list of the user's active or recovering injuries `I[]` (area, side, severity, `clinician_confirmed`, status), rule table `injury_rule`.

```
classify(E, I[]):
  result = allow
  for each injury i in I where i.status in (active, recovering) or (i.status = resolved and within prevention window):
    if E.body_regions does not intersect regions_loaded_by(i.area) and no stress tag match: continue
    rules = injury_rule where area = i.area
                        and (severity_band = band(i.severity) or severity_band is null)
                        and (requires_confirmed = false or i.clinician_confirmed)
                        and (exercise_tag in E.tags or stress_tag in E.stress_tags)
    if rules is empty:
       if i.status = active and i.severity >= 4 and region overlap: action = warn   # conservative default
       else: continue
    else: action = most_restrictive(rules.action)        # block > modify > warn > allow
    result = most_restrictive(result, action)
    collect reason and modify_to_exercise_id for the UI
  return result with reasons
```

- `band(sev)`: 0-3 mild, 4-6 moderate, 7-10 high. Unknown severity is treated as high.
- Resolved injuries use only rules flagged `applies_when_resolved` for 8 weeks.
- Side matters only when the rule is side-specific; otherwise treat as bilateral.
- Block hides the exercise everywhere (library, builder, programs, generator, substitution). If it is already in a saved plan, mark the item `blocked` and require removal or a substitute before the session starts.
- The rule table is content owned by the reviewer (see `docs/SAFETY_RULES.md`). The engine is code and must be unit-tested with fixtures; rule content ships only with reviewer sign-off. Until then, only the conservative default above applies.

### 5.2 Rehab plan state machine

States: `not_started -> phase_1 -> phase_2 -> phase_3 -> return -> completed`, plus `paused` and `needs_review`.

- Start: `phase_1` (most conservative) unless a clinician-set stage is entered (`UserRehabPlan.source = clinician`).
- Advance `phase_n -> phase_n+1`: all criteria for the phase are satisfied (each criterion type: `pain_max`, `sessions_completed`, `rom_self_report`, `strength_test_self_report`, `days_in_phase_min`) **and** the user confirms. Never auto-advance.
- Step back: pain above the phase `stop_threshold` in 2 consecutive rehab or workout sessions, or Flare-up tapped -> previous phase (or stay if `phase_1`), record `FlareUp`.
- Red flag answers -> `needs_review`: block rehab generation and show the condition-specific urgent guidance until acknowledged; recommend seeing a clinician.
- A clinician-entered plan: the app stores doses as given and never changes them; clinician prescriptions are strictly preserved without alteration.

### 5.3 Time-box generator (deterministic)

Input: minutes M, place, equipment set, goal, injuries. Output: warm-up (about 10-15% of M, min 3 min if loaded) + main blocks + cool-down.

1. Candidate exercises = library filtered by equipment, place, difficulty, `classify != block`.
2. Choose a template by goal and M (full body for M <= 30, upper/lower or push/pull/legs for longer).
3. Fill movement patterns in priority order; estimate time per exercise = sets x (work + rest).
4. Stop when estimated time is within 10% of M; seeded random tie-break so results are reproducible.
5. If any slot has no candidate, relax difficulty first, then equipment never; show the reason when a slot stays empty.

### 5.4 Offline sync protocol

- All writes from the client carry a client-generated UUIDv7 `client_id` and `Idempotency-Key`.
- Sessions and sets are created locally in IndexedDB first, queued, and replayed in order.
- Server upserts by `(user_id, client_id)`; replays return the same result.
- Conflicts: last-write-wins per field using `updated_at` from the server clock on arrival; sets are append-only, deletions are tombstones.
- Queue survives reload; shows pending count; retries with backoff; never drops items silently.

### 5.5 Progression caps (defaults, confirm with advisor)

- Overload suggestion: if the top of the rep range is hit for all sets in 2 consecutive sessions with RPE <= 8, suggest +1 load step (or +2.5-5%) next session.
- Weekly volume per muscle group may rise at most 10% over the 4-week average unless the user chose a program that says otherwise.
- After a flare-up or pain rise, cap suggestions at the previous session's load.
- Readiness low (2 of 3 answers poor): propose a lighter session.

### 5.6 Safety routing

Deterministic check on every clinical query and pain entry: keyword and pattern list from `docs/SAFETY_RULES.md` (SAFE-001..012). Match -> safety pathway response (static, reviewed clinical guidance). All safety triggers are logged to the append-only `safety_event` audit table without storing free text.

## 6. Non-functional requirements

| Area          | Requirement                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------ |
| Performance   | LCP < 2.5 s on mid-range phone over 4G; API p95 < 400 ms reads, < 800 ms writes                                    |
| Reliability   | 99.5% monthly; daily encrypted backups with point-in-time recovery; RPO 24 h, RTO 4 h; restore drill every quarter |
| Offline       | Planning and session logging offline with no duplicates on sync                                                    |
| Security      | `docs/SECURITY.md` is binding; OWASP ASVS L2 checklist; pen test before public launch                              |
| Privacy       | DPDP-oriented controls in `docs/SECURITY.md`; no health data in logs or analytics                                  |
| Accessibility | WCAG 2.2 AA; keyboard reordering; labelled charts                                                                  |
| Compatibility | Last 2 versions of Chrome, Safari, Edge, Firefox; Android and iOS browsers; width from 360 px                      |
| Cost          | Cap monthly infrastructure cost; 100% deterministic local rules engine                                             |
| Quality       | Safety rule unit tests and clinical coverage suites in CI block release on failure                                 |

## 7. Success metrics

| Metric                                           | Target             |
| ------------------------------------------------ | ------------------ |
| Activation: first session within 7 days          | 50%                |
| Week-4 retention                                 | 25%                |
| Median time to log a set                         | < 8 s              |
| Injury logged in under 2 min                     | 80% of tests       |
| Blocked exercises in generated plans             | 0                  |
| Weekly check-ins completed (2 of first 3 weeks)  | 50% of beta users  |
| Photo deletion requests completed within 30 days | 100%               |
| Must-block safety eval pass rate                 | 100%               |
| Rehab adherence (3+ sessions/week for 3 weeks)   | 70% of rehab users |
| Session data-loss incidents                      | 0                  |

## 8. Risks

| Risk                                   | Mitigation                                                                                          |
| -------------------------------------- | --------------------------------------------------------------------------------------------------- |
| No clinician to author or review rehab | Start content in week 1; launch 2 areas first; delay R3 rather than ship unreviewed content         |
| Exercise media is slow to produce      | 150 exercises at launch; own clips plus openly licensed sets with checked licences                  |
| Photo leak                             | Encryption, signed expiring links, no sharing, pen test, deletion tools                             |
| Body-image harm                        | Opt-in photos, mindset mode, zero automated body judgement                                          |
| Looks like another set logger          | Lead with injury-aware engine, rehab, and fast offline tracking; measure feature activation in beta |
| Scope creep                            | Release gates; a new feature replaces one of equal size                                             |

## 9. Open decisions (owner to answer; agent must not guess)

1. Which 4 injury areas launch first, and who authors and reviews the protocols?
2. Free forever or free core plus optional paid tier for heavy storage?
3. India only at launch? Languages after English and Hindi?
4. Source and licence of the first 150 exercise clips.
5. Name and brand clearance for "Fitness Hub".

## 10. Legal items for counsel (not engineering decisions)

Data protection obligations under India's Digital Personal Data Protection Act, 2023 and its rules; whether symptom tracking could count as medical-device software; consent wording for sensitive images; agreement with the reviewing physiotherapist; disclaimers and terms on calling content rehabilitation; licences for exercise media and protocols.
