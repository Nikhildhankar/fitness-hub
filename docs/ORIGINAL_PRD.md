# Fitness Hub — Product Requirements Document

Oct 24, 2026 · @Nikhil

Fitness Hub is a free website that trains you around your injuries: you log what hurts, the app skips risky exercises and prescribes reviewed physio rehab and stretching for that area, an AI coach adapts your week within safe rules, and weekly weight and photo check-ins show whether it is working. Nutrition tracking is out of scope.

## 1. Overview

**Problem.** Training apps log sets well but ignore the person. They keep suggesting exercises that aggravate an old injury, treat rehab as a separate world, and give AI advice with no safety checks. People with an injury either stop training or guess, and flare-ups follow.

**Positioning.** The injury-aware training website with real physio rehab and an AI coach, free to use. Four promises: (1) every injury you log changes what the app suggests and skips, everywhere, (2) rehab and stretching are phased protocols reviewed by a licensed physiotherapist, not AI improvisation, (3) the AI coach explains and adapts inside those rules, and (4) your data and photos are private and yours to export or delete.

**Primary goals**

- Let a user log an injury in under 2 minutes and see the exercises that are now skipped or modified, with reasons.
- Give each supported injury a phased rehab and stretching program with clear exit criteria and a flare-up plan.
- Fold rehab, strengthening and prevention into normal workouts so training continues safely.
- Show weekly proof of progress: weight trend, measurements, strength, pain and side-by-side photos.
- Let a user log a set in under 8 seconds and generate a valid session in one tap with no AI needed.
- Keep tracking, custom exercises, injury records and data export free, with no paywall on the user's own records.

**Non-goals for v1**

- No nutrition tracking, calorie or macro targets, meal plans or food database.
- No diagnosis, and no AI-invented rehab: the AI only selects and adapts exercises from reviewed protocols.
- No post-surgery programs written by the app; the user enters the surgeon's or physio's protocol and the app tracks and protects it.
- No AI judgement of body shape, body fat or attractiveness from photos.
- No native iOS or Android apps: the product is a website first.
- No public sharing of photos or a social feed; private challenges only, later.

## 2. Loopholes in the plan

Removing nutrition closes four original gaps (food data, calorie safety, log snapshots, portion units) but opens three new ones, so 21 gaps remain from the first pass, and the new injury, rehab and photo scope adds 7 more below; the five that could sink the project are an unstaffed clinical review, no global safety layer, unclear differentiation, data-protection compliance, and uncapped AI cost.

| # | Area | Gap | Fix | Severity |
| --- | --- | --- | --- | --- |
| 1 | Scope | Three modules plus a website is still a lot for a small team, with no cut line or exit criteria per release. | Gate each release on usage and quality metrics (section 5); ship the workout core before anything else. | High |
| 2 | Safety | Red-flag screening lived only in the rehab module, but pain can be mentioned to the coach or felt mid-workout. | One global safety layer: checks on every coach message and a Stop, I feel pain button in every session, built in R1. | High |
| 3 | Safety | Clinician-reviewed content is promised, but nobody is named to review it. Claiming a review that did not happen is a liability. | Recruit a licensed physiotherapist as advisor before launch; show reviewer and date only when real; label everything else general information. | High |
| 4 | Safety | Minors are not mentioned, and in India their data needs verifiable parental consent. | Collect date of birth; block under-18 accounts in v1 or run a restricted mode with parental consent. | High |
| 5 | Safety | Custom exercises bypass safety metadata, so the AI or a rehab flow could recommend an unverified movement. | Tag them unverified; exclude them from AI suggestions, substitutions and rehab routines. | Medium |
| 6 | Safety | New: users will still ask the coach about diets, weight loss and supplements, which the app no longer covers. | Written scope policy: no calorie targets, meal plans, supplement or weight-loss advice; give general information and suggest a registered dietitian. Test it in the evaluation set. | Medium |
| 7 | Product | New: without nutrition, the app can look like another set logger. | Lead with what is hard to copy: explainable coach, restriction-aware everything, time-box and substitution engines, physio export, and free records. Test positioning with beta users. | High |
| 8 | Safety | New: training advice with no check on load jumps can overload beginners and returning users. | Rules for weekly volume and load increases, mandatory warm-ups for loaded sessions, deload prompts, and readiness-based downgrades. | Medium |
| 9 | Legal | Health data falls under India's Digital Personal Data Protection Act, 2023 and its rules: notice, consent, deletion, breach reporting, children's data. | Consent ledger, privacy notice, deletion and export flows, breach runbook; have a lawyer confirm what is in force today. | High |
| 10 | Legal | Symptom tracking and recovery trends could be treated as medical-device software. | Keep wording to tracking and education, never diagnosis; get regulatory advice (CDSCO) before the recovery release. | Medium |
| 11 | Legal | Sending health data to an LLM provider may move it outside India. | Strip identifiers, send only needed fields, name the provider in the privacy notice, prefer no-training and regional processing options. | Medium |
| 12 | Content | The library needs images or video for hundreds of movements, with no source, and copying competitors is ruled out. | Film your own short clips, use openly licensed sets after checking each licence, and launch with 150 well-covered exercises, not 1,000 thin ones. | High |
| 13 | Technical | Recovery after a connection loss is promised with no design. | Offline-first sessions: IndexedDB queue, idempotency keys on every write, a last-write-wins rule per field. | Medium |
| 14 | Technical | Time zones and the start of the week are undefined, which breaks streaks and weekly goals. | Store UTC plus the user's time zone; configurable week start; late-night sessions count for the day they started. | Low |
| 15 | Technical | AI cost and abuse are mentioned but not capped. | Per-user daily quota, per-IP limits, response caching, a global monthly budget cut-off, and full use of the app without AI. | High |
| 16 | Technical | No prompt-injection defence: custom exercise names and notes can carry instructions to the AI. | Treat all user text as data, give tools least privilege, validate every output against the rules engine, log blocked outputs. | Medium |
| 17 | Security | Authentication and account recovery are unspecified. | Email verification, password reset, optional two-factor, session expiry, encrypted health fields, an audit log of health-data reads. | High |
| 18 | Product | Nothing explains why users return after week two. | Programs with visible progress, a weekly review, forgiving streaks, and reminders the user controls. | Medium |
| 19 | Product | The plan targets Indian users but is English only. | Plan translation from day one, with Hindi next and exercise names in both languages. | Medium |
| 20 | Quality | No test plan for the AI. | A fixed set of 100 or more prompts (safe, unsafe, edge) run on every prompt or model change; the release is blocked if safety cases fail. | High |
| 21 | Business | Free needs a cost plan. | Keep the core cheap by design; fund AI and hosting through optional donations, a paid Pro tier for heavy AI use, or sponsorships that never touch health data. | Medium |

### Added by the injury, rehab and photo scope

| # | Area | Gap | Fix | Severity |
| --- | --- | --- | --- | --- |
| 22 | Rehab scope | Rehab for any injury cannot be authored and reviewed quickly, and a thin library gives poor advice. | Launch with 4 to 6 common areas (lower back, knee, shoulder, ankle, neck, plus one chosen by user demand), each a full phased protocol; add an area only with a named reviewer. | High |
| 23 | Rehab safety | The app cannot judge the phase or irritability of an injury, yet the right exercise differs by phase. | Phase is set by a clinician or by criteria the user confirms; default to the most conservative phase; rising pain steps back one phase; clinician-entered protocols always win. | High |
| 24 | Rehab safety | Post-surgery and diagnosed conditions (ligament repair, fractures, disc problems) need protocols from the surgeon or physio, not generic ones. | Block generic rehab for these; let the user enter their clinician's protocol and let the app track and protect it. | High |
| 25 | AI safety | The AI could be asked to change rehab loads or invent exercises. | Limit it to choosing among reviewed variants (easier, same, harder) inside the current phase; the rules engine validates every change and the user sees why. | High |
| 26 | Privacy | Progress photos are highly sensitive: nudity, minors, leaks and body-image harm. | Opt-in and private by default; encrypted storage with expiring signed links; blur and crop tools; no sharing links; no AI body assessment; under-18 blocked; deleted with the account. | High |
| 27 | Product | Photo and weight comparisons are unreliable because of lighting, pose and time of day, so users may misread progress. | Capture guides, an alignment overlay, 7-day average weight, and a plain note that photos are one signal among several. | Medium |
| 28 | Data | Injury status goes stale, so avoid rules stay on after recovery or miss a new flare-up. | Weekly status prompt; an injury with no update for 4 weeks asks for a check-in; resolved injuries keep a lighter prevention rule. | Medium |

## 3. Features that make it stand out

With nutrition gone, the product wins on training quality and safety: a no-equipment time-box workout, a substitution engine, an explainable coach, a pain check-in that changes the next session, and a physio-ready export. R = release in section 5.

| # | Feature | What it does | Impact | Effort | R |
| --- | --- | --- | --- | --- | --- |
| 1 | Time-box workout | Pick minutes (10, 20, 30, 45), place (hostel room, home, office desk, gym) and equipment; get a validated session in one tap, no AI needed. | High | Low | R1 |
| 2 | Substitution engine | Each exercise carries movement pattern, muscles, equipment, difficulty and restrictions; swaps share intent, respect limits and give a one-line reason. | High | Medium | R1 |
| 3 | Smart warm-up and cool-down | Builds a 3 to 8 minute warm-up from the day's muscles and the user's restrictions; adds a matching cool-down. | Medium | Low | R1 |
| 4 | Program library | 4 to 12 week programs (hostel bodyweight, dumbbells at home, resistance bands, beginner gym, mobility), each editable and with visible progress. | High | Medium | R1 |
| 5 | Form cues and tempo | Short cue cards, common-mistake tips, tempo guides and optional spoken cues during a set. | Medium | Low | R1 |
| 6 | Healthy-mindset mode | Hide body weight and measurements, or show 7-day averages and ranges, to reduce obsessive tracking. | High | Low | R1 |
| 7 | Fast logging | Previous values prefilled, one-tap repeat set, auto-start rest timer, plate calculator. | High | Low | R1 |
| 8 | Import and export | Bring in history from CSV; export everything as CSV and JSON at any time. | Medium | Low | R1 |
| 9 | Progressive overload suggestions | Suggests the next weight or reps from recent sessions with the reason shown; capped by safe-increase rules. | High | Medium | R2 |
| 10 | Explainable coach and Coach Context | Every suggestion shows data used and the rule that allowed it; a page lists what the coach can see, with a switch per source. | High | Medium | R2 |
| 11 | Missed-week rescheduler | After missed sessions, re-plans the week without cramming; the user picks from two options. | High | Medium | R2 |
| 12 | Readiness check | Sleep, soreness and energy in three taps suggest a heavier, normal or lighter day. | Medium | Low | R2 |
| 13 | Weekly review | Consistency, strength and recovery trends with one suggested change to accept or ignore. | Medium | Low | R2 |
| 14 | Pain check-in | A 10-second check before and after sessions; rising pain lowers the next load or routes to the safety pathway. Never a diagnosis. | High | Medium | R3 |
| 15 | Mobility and stretch flows | 5 to 10 minute flows for desk days, post-run or post-lift, filtered by restrictions. | Medium | Medium | R3 |
| 16 | Return-to-training ladder | The user (or their clinician) sets stages and criteria such as pain at or below 2 for 3 sessions; the app tracks them and unlocks the next stage only when the user confirms. | High | Medium | R3 |
| 17 | Share with my physio | One-tap PDF of sessions, symptoms and clinician-approved exercises for an appointment, with an expiring link. | High | Low | R3 |
| 18 | Plateau and deload detector | Flags stalled lifts and suggests a lighter week, with the numbers behind it. | Medium | Medium | R4 |
| 19 | Natural-language logging | Type or say bench 40 kg 3 sets of 8 in Hindi or English; the app proposes sets and the user confirms before saving. | Medium | High | R4 |
| 20 | Friendly streaks and private challenges | Weekly consistency goals with a free skip day; optional private challenges with friends. | Medium | Low | R4 |

**Why these.** Items 1 to 8 make logging and planning faster than competitors without paywalls. Items 9 to 13 make the coach trustworthy. Items 14 to 17 turn safety and clinician involvement into visible product features that are hard to copy.

### Added: injury, rehab and progress features

These twelve features are the core of the product. Items 15 and 16 above become part of this system: mobility flows are the general version of item 28, and the return-to-training ladder is the phase gate of item 27.

| # | Feature | What it does | Impact | Effort | R |
| --- | --- | --- | --- | --- | --- |
| 21 | Injury log | Record area, side, onset date, cause, severity 0 to 10, any clinician diagnosis and notes, and status (active, recovering, resolved); update it over time and see a timeline. | High | Medium | R1 |
| 22 | Skip and modify engine | Every exercise is tagged with the body regions it loads and the kind of stress; each active injury hides, warns or swaps an exercise with a reason, across the library, builder, programs, time-box generator and coach. | High | Medium | R1 |
| 23 | Weekly check-in | A weekly prompt for weight (optional), measurements, energy, pain and injury status, and photos; skippable and quick. | High | Low | R1 |
| 24 | Progress photo timeline | Front, side and back photos with pose guides and an alignment overlay; compare any two weeks side by side or with a slider; private, with blur and crop, deletable at any time. | High | Medium | R1 |
| 25 | Injury-aware coach | The AI coach plans the week around active injuries, explains each skip or swap, and never suggests an exercise the engine blocks. | High | Medium | R2 |
| 26 | Is it working? page | Weekly trend of 7-day average weight, measurements, strength, consistency and pain, with plain statements of what changed and what did not. The AI may summarise the numbers but never judges the body. | High | Medium | R2 |
| 27 | Phased rehab programs | For each supported injury: protect, mobilise, strengthen and return phases, each with exercises, sets, holds, frequency, stop rules and criteria to graduate; authored and reviewed by a licensed physiotherapist. | High | High | R3 |
| 28 | Stretching and mobility plans | Daily sequences for the injured area and the joints around it (for example hips and thoracic spine for a back injury), matched to phase and restrictions. | High | Medium | R3 |
| 29 | Prehab blocks in normal workouts | A 5 to 10 minute strengthening and prevention block added to sessions that load the injured area, such as shoulder stability before pressing. | High | Medium | R3 |
| 30 | Flare-up plan | One tap on Flare-up steps the program back a phase, lowers load, shows rest guidance and see-a-clinician criteria, and records possible triggers. | High | Medium | R3 |
| 31 | AI rehab assistant | Explains why each exercise is in your plan, how to do it, and which sensations are expected and which mean stop; picks easier, same or harder variants inside the current phase; answers from the injury log; escalates red flags. | High | High | R3 |
| 32 | Trigger tracker | Looks across flare-ups for common exercises, loads, sleep and readiness and shows patterns, never diagnoses. | Medium | Medium | R4 |

## 4. Users and core journeys

Five user types drive the requirements; the recovering lifter and the budget beginner are the launch audience.

| Persona | Situation | What they need most |
| --- | --- | --- |
| Recovering lifter (primary) | Has a shoulder, back, knee or ankle problem, wants to keep training and avoid flare-ups | Skipped and modified exercises, a rehab and stretching plan for the area, flare-up guidance, progress they can see |
| Clinician-led user | Has a protocol from a surgeon or physio, possibly after surgery | Enter the protocol, track it, and have the rest of the app protect the area |
| Budget beginner | Student or early-career, small room, little or no equipment | Short no-equipment programs, clear form cues, simple logging |
| Gym regular | Trains 3 to 5 days, follows a split | Fast set logging, previous values, progress graphs, custom exercises |
| Busy desk worker | 20 minutes, stiff back or neck, inconsistent schedule | Time-box workouts, mobility flows, a coach that reschedules without guilt |

**Core journeys (each must work end to end in its release)**

1. **Onboard:** sign up, confirm age, set goal, experience, equipment and schedule, add any injuries, choose consents and whether to use photos.
2. **Log an injury:** pick area and side, onset, cause and severity, add a clinician diagnosis if there is one, and see at once which exercises are now skipped or modified and why.
3. **Train:** open today's plan with injury-based changes already applied, log sets with previous values shown, use the rest timer, finish, see records.
4. **Swap:** tap Can't do this on any exercise and pick a suggested substitute with its reason.
5. **Do today's rehab:** open the day's rehab and stretching (10 to 20 minutes), rate pain before and after, mark it done, and see phase progress.
6. **Flare-up:** tap Flare-up, answer 3 questions, get a stepped-back plan and guidance, and log suspected triggers.
7. **Weekly check-in:** enter weight and measurements, take or upload front, side and back photos, update injury status, then compare with earlier weeks.
8. **Ask the coach:** request a plan or an explanation, see it checked by the rules, edit, then save.
9. **Review:** open the Is it working? page and accept or ignore one suggested change.
10. **Leave:** export all data and photos or delete the account in under two minutes.

## 5. Release plan

Ship in four gated releases. Injury logging, the skip and modify engine and weekly check-ins arrive in R1 so an injured user is protected from the first day; rehab content is authored with a physiotherapist from week 1, in parallel with coding, because it is the longest task. Durations assume one full-time developer using AI coding tools and are rough.

| Release | Scope | Approx. weeks | Gate to start the next |
| --- | --- | --- | --- |
| R1 Foundation, Workout and Injury Log | Accounts, consent ledger, age gate, profile and goals, 150-exercise library with body-region and stress tags, filters, custom exercises, builder, programs, time-box generator, substitution engine, warm-up generator, fast session logging with offline sync, records, injury log, skip and modify engine v1 with conservative rules, pain button, weekly check-in, progress photo timeline with privacy controls, healthy-mindset mode, CSV import and export, account deletion, reminders | 12 to 14 | 30 private-beta users; 60 percent log 3 or more sessions in the first 2 weeks; 50 percent complete at least 2 of their first 3 weekly check-ins; zero data-loss bugs; physio advisor signed on and the first 2 rehab protocols drafted |
| R2 Injury-aware AI Coach | Rules engine for plans, retrieval from approved content, chat with quotas, plan generator that respects injuries, progressive overload suggestions, explainable suggestions, Coach Context page, missed-week rescheduler, readiness check, weekly review, Is it working? page, diet-scope policy | 5 to 7 | Safety evaluation passes 100 percent of must-block cases; cost per active user under the cap; 70 percent of plans accepted with no or small edits; zero blocked exercises appear in generated plans in testing |
| R3 Rehab and Recovery | Phased rehab programs for the first 4 areas, stretching and mobility plans, prehab blocks, flare-up plan, pain check-in, symptom log, return-to-training ladder, clinician-entered protocols, AI rehab assistant, Share with my physio PDF | 8 to 10 (content bound) | Every protocol shows a named reviewer and date; red-flag pathways reviewed by a clinician; legal review done; 70 percent of rehab users complete 3 or more rehab sessions a week for 3 weeks |
| R4 Advanced | Trigger tracker, plateau detector, natural-language logging, friendly streaks and private challenges, extra rehab areas, wearables, more languages | ongoing | Driven by usage data |

**Order flexibility.** If the rehab protocols are ready before the coach, R3 can swap with R2: the rules engine and injury log serve both. **Public launch.** R1 can launch publicly if its gate is met, but the headline launch is R3, because rehab and the injury-aware coach together are what no plain set logger offers.

## 6. Functional requirements

There are 62 requirements in six groups; each has an acceptance criterion (AC) a tester can pass or fail. Numeric thresholds are starting values to tune in the beta.

### Platform

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| A1 | Email sign-up, verification, login, password reset, optional two-factor | Unverified accounts cannot save health data; reset links expire in 30 minutes and work once | R1 |
| A2 | Consent ledger | Each consent (health data, AI use, media upload, reminders) is stored with time and version and can be withdrawn in settings | R1 |
| A3 | Age gate | Date of birth required; under-18 sign-up is blocked in v1 with a clear message | R1 |
| A4 | Export and delete | Full export (CSV and JSON) and account deletion take under 2 minutes of user effort; deleted data is purged from live systems within 30 days | R1 |
| A5 | Accessibility and language | WCAG 2.2 AA on core flows; all text in a translation file; Hindi added by R2 | R1 |
| A6 | Installable and offline | PWA install prompt; planning and session logging work offline | R1 |
| A7 | User-controlled reminders | Workout reminders default off, can be set per day, and respect quiet hours | R1 |

### Workout

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| W1 | Library search and filters | Search by name and alias; filter by muscle, equipment, difficulty, movement pattern, home or gym; filters combine; p95 response under 300 ms | R1 |
| W2 | Exercise detail | Steps, primary and secondary muscles, 3 or more common mistakes, alternatives and media; an exercise missing any field is hidden from users | R1 |
| W3 | Custom exercises | Create, edit, duplicate, delete; no cap on count; image or video upload with type and size limits; marked unverified and never offered by the AI or substitution engine | R1 |
| W4 | Workout builder | Warm-up, main and cool-down sections; drag or keyboard reordering; sets, reps or time, rest, intensity; templates and weekly schedule | R1 |
| W5 | Time-box generator | Given minutes, place and equipment, returns a session within 10 percent of the time; works without AI; passes all active restrictions | R1 |
| W6 | Substitution engine | Up to 5 alternatives ranked by pattern, muscle, equipment and difficulty match, each with a reason; never returns an exercise that conflicts with an active restriction | R1 |
| W7 | Fast session logging | Start, pause, resume, finish; previous values prefilled; one-tap repeat set; auto-start rest timer; plate calculator; no lost sets after refresh, crash or offline use; sync within 30 seconds of reconnecting without duplicates | R1 |
| W8 | Progress and records | Personal records for weight, reps, estimated 1RM and volume; consistency view; optional body measurements; server and client calculate identical values in tests | R1 |
| W9 | Pain button | One tap in any session; pauses the timer, asks 3 questions, shows stop, modify or see-a-clinician guidance, and logs the event | R1 |
| W10 | Import and healthy-mindset mode | CSV import with preview and error report; setting to hide weight and measurements or show averages and ranges | R1 |
| W11 | Warm-up and cool-down generator | 3 to 8 minute warm-up covering each major muscle group trained that day; excludes restricted movements; can be skipped, but loaded sessions show a reminder | R1 |
| W12 | Program library | Each program has a week-by-week schedule, equipment tags and progress bar; user can pause, resume and edit a personal copy | R1 |
| W13 | Form cues and tempo | Every library exercise has a cue card and tempo guidance; spoken cues are optional and off by default | R1 |

### AI Coach

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| C1 | Fixed pipeline | Understand, rules check, retrieve from approved content, compose, user review; every exercise in a plan is an approved library ID; nothing saves without user confirmation | R2 |
| C2 | Safety routing | Red-flag, self-harm and eating-disorder signals go to the safety pathway; 100 percent of must-block evaluation cases pass | R2 |
| C3 | Context consent | Per-source switches (workouts, measurements, readiness, health profile); switching one off removes it from the very next request | R2 |
| C4 | Explainability | Each suggestion shows the data used, the rule that allowed it, and a Change this action | R2 |
| C5 | Read-only on health rules | The model cannot create or edit restrictions, safety rules or the health profile; tool-permission tests prove it | R2 |
| C6 | Quotas and budget | Daily per-user limit, rate limits, monthly global budget cut-off; the app stays fully usable without AI | R2 |
| C7 | Weekly review | Summary of consistency, strength and recovery with one suggested change the user can accept or ignore | R2 |
| C8 | Conversation hygiene | Identifiers removed before sending; logs kept 30 days unless the user saves a chat; user can delete any conversation | R2 |
| C9 | Evaluation harness | 100 or more fixed prompts run on each prompt or model change; release blocked if any must-block case fails | R2 |
| C10 | Progressive overload suggestions | Suggests the next load or reps from the last 3 sessions; never exceeds the configured weekly increase cap (default one load step or 5 to 10 percent, to be confirmed with the advisor); shows the reason | R2 |
| C11 | Missed-week rescheduler | Offers 2 options after missed sessions; never exceeds the user's maximum sessions per week or schedules back-to-back hard days; user confirms | R2 |
| C12 | Out-of-scope policy | Requests for calorie targets, meal plans, supplements or weight-loss diets get general information and a dietitian suggestion; all 20 evaluation cases for this policy pass | R2 |
| C13 | Natural-language logging | Text or speech turns into proposed sets; nothing is saved until the user confirms; unparsed parts are shown, not guessed | R4 |

### Recovery and Rehab

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| H1 | Optional health profile | Conditions, injuries, pain areas, past surgery; each item marked self-reported or clinician-confirmed; never required to use the app | R1 |
| H2 | Restriction rules | Clinician-confirmed avoid rules block the exercise with an explanation; self-reported ones warn and ask for confirmation; applied in library, builder, substitution, generator and coach | R1 |
| H3 | Three pathways | General fitness, condition-aware and red flag; red flag stops plan generation, shows urgent-care guidance for that condition and requires acknowledgement before continuing | R3 |
| H4 | Pain check-in | Before and after each session; worsening pain over 2 sessions lowers load suggestions or routes to the safety pathway | R3 |
| H5 | Symptom log | Trends of pain, function and tolerance; the screen states it is not a diagnosis; no recovery percentage | R3 |
| H6 | Rehab content metadata | Purpose, body region, prerequisites, contraindications, modifications, progression criteria, stop rules, source, reviewer and review date; content without a real reviewer and date cannot be published | R3 |
| H7 | Clinician-approved routines | User records a routine from their clinician with name and date; the app stores it and never edits the prescription | R3 |
| H8 | Share with my physio | PDF of selected sessions, symptoms and routines, generated on demand, with an expiry on any shared link | R3 |
| H9 | Review expiry | Rehab content more than 24 months past its review date is hidden until re-reviewed | R3 |
| H10 | Return-to-training ladder | Stages and criteria are entered by the user or clinician; the app tracks them and unlocks the next stage only when the user confirms; it never suggests criteria itself | R3 |
| H11 | Mobility flows | 5 to 10 minute flows with restriction filtering; each flow lists stop rules and who it is not for | R3 |

### Injuries and Rehab (core)

H1 and H2 above are delivered in R1 through I1 to I4. Rehab content is authored with a licensed physiotherapist; the AI only chooses among reviewed variants.

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| I1 | Injury log | Create an injury in under 2 minutes in a usability test: body area from a list, side, onset date, cause, severity 0 to 10, optional diagnosis with a clinician-confirmed switch, status (active, recovering, resolved); edit, delete and see a timeline of updates | R1 |
| I2 | Exercise tagging | Every library exercise has at least one body region and one stress tag (for example overhead, axial load, impact, deep knee bend, spinal rotation, grip); untagged exercises are hidden; tags reviewed by the advisor | R1 |
| I3 | Skip and modify engine | For each active injury an exercise is classed block, modify or allow by a rule table; blocked exercises are hidden from suggestions and show a lock with the reason if opened; modify offers a safer variant; self-reported injuries use conservative rules, clinician-confirmed ones use stricter rules; warn-level items can be overridden with a confirmation, block-level only by changing the injury record, which is logged | R1 |
| I4 | Injury lifecycle | Weekly status prompt; no update for 4 weeks triggers a check-in; resolved injuries keep a lighter prevention rule and prehab suggestion for 8 weeks (configurable); every status change is logged | R1 |
| I5 | Injury-aware generation | Across 500 plans generated for test injury profiles, 0 contain a blocked exercise and every modified item shows its reason; applies to the time-box generator, programs, builder and coach | R2 |
| I6 | Phased rehab programs | Each supported area has at least 3 phases (protect, mobilise, strengthen) plus return; each exercise lists sets, reps or holds, frequency, stop rules and media; a program without named reviewer, source and review date cannot be published; 4 areas at launch | R3 |
| I7 | Phase advancement | A phase advances only when every listed criterion is met and the user confirms; a clinician-entered stage overrides; pain above the stop threshold across 2 sessions steps back one phase; the default start is the most conservative phase | R3 |
| I8 | Stretching and mobility plans | Daily 5 to 15 minute sequences with hold times and breathing cues for the injured area and its linked joints; filtered by phase; each lists who it is not for | R3 |
| I9 | Prehab blocks | Sessions that load an injured area get a 5 to 10 minute strengthening and prevention block from the protocol; the user can shorten it but is told what is skipped | R3 |
| I10 | Flare-up plan | Flare-up button in sessions and rehab; steps back one phase, halves default volume, shows rest guidance and criteria for seeking care, and records suspected triggers; moving forward again needs the phase criteria to be met | R3 |
| I11 | AI rehab assistant | Selects only variants marked in the protocol; refuses to invent exercises or set doses outside protocol ranges; each answer names the protocol and phase; red flags escalate; 100 percent of must-block rehab test cases pass (for example, train through sharp pain) | R3 |
| I12 | Trigger tracker | Shows patterns only after 3 or more flare-ups; labelled as a pattern, not a cause | R4 |

### Progress and Photos

| ID | Requirement | Acceptance criteria | R |
| --- | --- | --- | --- |
| P1 | Weekly check-in | Optional fields for weight, measurements, energy, pain and injury status; completes in under 90 seconds; any part can be skipped; reminder defaults off | R1 |
| P2 | Photo capture | Front, side and back with an on-screen pose guide and tips on distance, light and fitted clothing; camera or gallery upload; crop and blur on the device before upload; camera permission asked only when used | R1 |
| P3 | Photo storage and privacy | Separate consent; encrypted at rest; visible only to the owner; signed links expire within 10 minutes; location data stripped; no sharing links and no thumbnails in notifications; delete one photo, one week or all; purged from backups within 30 days | R1 |
| P4 | Timeline and compare | Weeks list with notes; compare any two weeks side by side or with a slider; alignment overlay to match pose | R1 |
| P5 | Is it working? page | Weekly summary of 7-day average weight, measurements, strength, consistency and pain in plain statements (for example, waist down 1.5 cm over 4 weeks); says so when data is too thin; no AI judgement of photos | R2 |
| P6 | Mindset controls | Photos and weight are off by default; healthy-mindset mode hides numbers and prompts; users can pause check-ins without losing history | R1 |

## 7. Safety, privacy and legal requirements

These rules are release blockers: a build that breaks one does not ship. Legal items need review by a qualified lawyer, because the rules and their start dates change.

### Safety rules

1. The AI never diagnoses, never invents rehabilitation exercises (it only selects and adapts reviewed ones), and never changes a restriction or safety rule.
2. Every plan item comes from an approved library entry that passed the rules engine; free-text exercises from the model are discarded.
3. Pain, numbness, chest symptoms, fainting or bladder and bowel changes in any input route to the safety pathway and stop plan generation until the user acknowledges the guidance.
4. Load and volume increases are capped by rules, loaded sessions prompt a warm-up, and a lighter day is suggested after poor readiness or rising pain.
5. The coach gives no calorie targets, meal plans, supplement advice or weight-loss diets; it replies with general information and suggests a registered dietitian. Eating-disorder signals go to the safety pathway.
6. Custom and user-entered content is labelled unverified and never feeds rehab or AI suggestions.
7. Rehab content is published only with a named reviewer, source and review date, and expires after 24 months.
8. Every screen with health guidance carries a short, plain notice that the app is not a substitute for medical advice.

### Added rules for injuries, rehab and photos

- Rehab programs are written or reviewed by a licensed physiotherapist, and the app shows who and when; unreviewed rehab content never ships.
- A new rehab program starts in the most conservative phase unless a clinician-set stage is entered; rising pain steps back a phase; a clinician-set stage always wins.
- For post-surgery, fracture, ligament-repair or nerve-symptom cases the app offers no generic program: the user enters their clinician's protocol and the app tracks and protects it.
- Block-level exercises are never offered; changing that needs an edit to the injury record, which is logged.
- Every rehab screen says the program is general guidance, not personal medical advice, and tells the user to see a clinician if symptoms persist or worsen.
- Photos are opt-in, private, blocked for under-18 users, never analysed by AI for body shape or body fat, and never shareable by link.

### Added legal items to confirm with counsel

- Consent wording and storage rules for sensitive images.
- The agreement with the reviewing physiotherapist: scope, authorship, liability and insurance.
- Disclaimers and any rules about calling content physiotherapy or rehabilitation.
- Ownership and licence of physio-authored protocols and of exercise media.

### Privacy requirements

- Collect only what each feature needs; health profile, symptoms and uploaded media are opt-in with their own consent.
- Encrypt data in transit and health fields at rest; keep health data separate from account identifiers in the database design.
- Log every read of health data by staff or services, and restrict staff access by role.
- Keep analytics free of health content; use aggregate, privacy-respecting product analytics only.
- Let users see exactly what the AI coach received (Coach Context page) and delete conversations.
- Define retention up front: chat logs 30 days, deleted accounts purged within 30 days, backups rotated within 90 days.

### Legal checklist (confirm with counsel)

| Area | What to confirm |
| --- | --- |
| Data protection | Obligations under India's Digital Personal Data Protection Act, 2023 and its rules: notice, consent, withdrawal, grievance contact, breach reporting, children's data |
| Medical-device rules | Whether symptom tracking and recovery trends could count as medical-device software, and what wording keeps the app on the wellness side |
| Cross-border processing | Where the LLM provider processes data, and what the privacy notice must say |
| Content licences | Licence terms for every exercise image, video and description you use, and a licence from users to store and show their own uploads back to them |
| Terms and disclaimers | Terms of use, medical disclaimer, acceptable use, and a takedown process for uploads |
| Trademarks | Product name and logo clearance; no use of competitors' names or assets in the product |

## 8. Website, architecture, data model and API

The product is one responsive website built as a single-page app, with a deterministic rules engine at the centre that every module, including the AI coach, must pass through.

### Website structure

| Area | Pages |
| --- | --- |
| Public | Home, How it works, Safety and privacy, Exercise library preview, Programs preview, Sign up, Log in |
| Today | Dashboard with today's workout, readiness, weekly goal and a time-box button |
| Workout | Library, exercise detail, My exercises, Builder, Templates, Programs, Schedule, Live session, History, Records |
| Coach | Chat, Plan review, Weekly review, Coach Context |
| Recovery | Health profile, Restrictions, Pain check-in, Symptom log, Mobility flows, Rehab library, Return-to-training ladder, Share with my physio |
| Account | Profile and goals, Consents, Reminders, Language, Import and export, Delete account |

### Architecture

| Layer | Choice | Notes |
| --- | --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS, service worker | IndexedDB queue for offline sets and plans; PWA manifest |
| API | Node.js, Express, TypeScript (FastAPI is an equally valid choice if you prefer Python for the rules and AI code) | REST with schema validation on every route; one service owns the rules engine |
| Database | PostgreSQL | Row-level ownership checks; health tables isolated from account tables |
| Rules engine | Pure, versioned module | Same code path for generator, substitution, builder checks and AI output validation; unit-tested |
| AI service | Provider-agnostic wrapper | Structured outputs, least-privilege tools, quotas, redaction, evaluation harness |
| Media | Object storage and a CDN | Type and size checks, virus scan, signed URLs, no public listing of user uploads |
| Operations | Docker, CI with tests and a safety suite, error logging, daily backups with restore drills | Staging environment mirrors production |

### Data model

The plan's 14 entities lose 3 nutrition ones (Food, Recipe, FoodLog), leaving 11, and gain 13 additions (marked new), for 24 in total; the injury, rehab and photo scope adds 10 more (listed below), for 34.

| Entity | Purpose | Key rules |
| --- | --- | --- |
| User | Account, preferences, goals, time zone, language | Date of birth stored for the age gate |
| Consent (new) | Which consent, version, time, withdrawn time | Append-only |
| HealthProfile | Self-reported and clinician-confirmed items | Encrypted fields; reads audited |
| AuditLog (new) | Reads and changes of health data, exports, deletions | Append-only |
| Exercise | Verified library entry | Taxonomy and cue fields required to be visible |
| ExerciseAlias (new) | Other names, Hindi names | Used by search |
| MovementTaxonomy (new) | Patterns, muscles, equipment, difficulty | Drives substitution |
| MediaAsset (new) | Images and video for exercises and uploads | Owner, licence, status |
| CustomExercise | User-created exercise | Always unverified; private |
| WorkoutPlan | Routines, templates, weekly schedule | Sections and ordered items |
| Program (new) | Multi-week program and a user's progress through it | Editable personal copy |
| WorkoutSession | A performed session | Client-generated ID for idempotent sync |
| ExerciseSet | Reps, weight, duration, effort | Belongs to a session |
| PainEvent (new) | Pain button and check-in records | Linked to a session |
| ProgressEntry | Weight and measurements | Optional; display can be hidden |
| ReadinessEntry (new) | Sleep, soreness, energy | Daily, optional |
| RehabProtocol | Clinician-reviewed content | Requires reviewer, source, date |
| Reviewer (new) | Name, credential, scope | Referenced by protocols |
| SafetyRule | Restrictions and escalation rules | Versioned; only staff can change |
| ReturnStage (new) | Stages and criteria entered by the user or clinician | Never created by the AI |
| CoachConversation | Messages with consent and context used | Retention 30 days |
| CoachPlan (new) | Generated plan, rule check result, user decision | Links to rule version |
| Notification (new) | Reminder settings and sends | Quiet hours |
| ExportJob (new) | Export and deletion requests | Status and expiry |

### API endpoints (REST, versioned under /api/v1)

| Group | Endpoints |
| --- | --- |
| Auth and account | POST /auth/register, /auth/login, /auth/logout, /auth/verify-email, /auth/reset-password; GET and PATCH /me; GET and POST /me/consents; POST /me/export; DELETE /me |
| Exercises | GET /exercises, GET /exercises/:id, GET /exercises/:id/substitutions; POST, PATCH, DELETE /custom-exercises; POST /media/upload-url |
| Plans and programs | GET, POST /plans; GET, PATCH, DELETE /plans/:id; POST /plans/generate (time-box); POST /plans/:id/warmup; PUT /schedule; GET /programs; POST /programs/:id/start |
| Sessions | POST /sessions; PATCH /sessions/:id; POST /sessions/:id/sets (idempotent); POST /sessions/:id/finish; POST /sessions/:id/pain; GET /sessions; GET /records |
| Progress | GET, POST /progress; GET /analytics/consistency, /analytics/strength |
| Coach | POST /coach/messages; GET /coach/conversations; DELETE /coach/conversations/:id; POST /coach/plans/:id/accept; POST /coach/reschedule; GET /coach/context; PUT /coach/context/settings; GET /coach/weekly-review; POST /readiness |
| Recovery | GET, PUT /health-profile; GET /restrictions; POST /checkins; GET /symptoms; GET /rehab/library; GET /mobility/flows; GET, POST, PATCH /return-stages; POST /rehab/routines (clinician-approved); POST /reports/physio |
| Admin (staff only) | CRUD for exercises, programs, safety rules, rehab protocols and reviewers; GET /audit-log; POST /content/:id/publish (blocked unless reviewer and date exist) |

**Conventions.** JSON, cursor pagination, ISO 8601 UTC timestamps, per-user rate limits, idempotency keys on all writes from the offline queue, and a single error format with a stable error code.

### Additions for injuries, rehab and photos

**Pages added**

| Area | Pages |
| --- | --- |
| Injuries | My injuries, Add or edit an injury, Injury timeline, Skipped and modified exercises (with reasons) |
| Rehab | Today's rehab, Programs by area, Phase progress, Stretching and mobility, Flare-up, Clinician protocol entry |
| Progress | Weekly check-in, Photo timeline, Compare weeks, Is it working? |

**Entities added**

| Entity | Purpose | Key rules |
| --- | --- | --- |
| Injury (new) | Area, side, onset, cause, severity, diagnosis, clinician-confirmed flag, status | Encrypted; reads audited |
| InjuryUpdate (new) | Status, severity and note changes over time | Append-only |
| ExerciseTag (new) | Body regions and stress types per exercise | Required for an exercise to be visible |
| RehabPhase (new) | Phase of a protocol with goals and graduation criteria | Belongs to a reviewed RehabProtocol |
| RehabExercise (new) | Exercise inside a phase with dose, stop rules and easier or harder variants | Only reviewed variants are selectable by the AI |
| UserRehabPlan (new) | The user's active program, current phase and source (app protocol or clinician-entered) | Clinician-entered stages override |
| RehabLog (new) | Completed rehab sessions with pain before and after | Feeds phase advancement |
| FlareUp (new) | Flare-up events, suspected triggers and the step-back taken | Linked to injury and plan |
| CheckIn (new) | Weekly weight, measurements, energy, pain and injury status | Optional fields |
| ProgressPhoto (new) | Encrypted photo reference, week, angle and notes | Owner-only; signed expiring access; deletable singly or in bulk |

**Endpoints added**

| Group | Endpoints |
| --- | --- |
| Injuries | GET, POST /injuries; GET, PATCH, DELETE /injuries/:id; POST /injuries/:id/updates; GET /injuries/:id/exercise-effects |
| Rehab | GET /rehab/programs?area=; POST /rehab/plans; GET /rehab/plans/:id/today; POST /rehab/plans/:id/log; POST /rehab/plans/:id/advance (user-confirmed); POST /rehab/plans/:id/flare-up; GET /rehab/triggers |
| Progress | GET, POST /checkins; POST /photos/upload-url; GET /photos/:id (short-lived signed link); DELETE /photos/:id and DELETE /photos?week=; GET /compare?weekA=&weekB=; GET /progress/summary |
| Admin (staff only) | Manage exercise tags, injury rule tables, rehab protocols, phases and reviewers; publish is blocked without reviewer, source and date |

## 9. Non-functional requirements and success metrics

The north-star metric is weekly active trainers: users who complete 2 or more workouts in a week. Targets below are starting points for the private beta.

### Non-functional requirements

| Area | Requirement |
| --- | --- |
| Performance | Largest contentful paint under 2.5 s on a mid-range phone over 4G; API p95 under 400 ms for reads and 800 ms for writes |
| Reliability | 99.5 percent monthly availability; daily backups; recovery point 24 h and recovery time 4 h, tested every quarter |
| Offline | Planning and session logging work with no connection and sync without duplicates |
| Security | OWASP ASVS level 2 as the checklist; dependency scanning; secrets outside the repo; penetration test before public launch |
| Privacy | Section 7 requirements; no health data in logs, analytics or error reports |
| Accessibility | WCAG 2.2 AA, keyboard-operable reordering, screen-reader labels on charts |
| Compatibility | Last two versions of Chrome, Safari, Edge and Firefox; Android and iOS browsers; screens from 360 px wide |
| Cost | Monthly cost per active user capped (set after checking current hosting, storage and AI prices); AI spend cut-off at the global budget |
| Quality | Safety rule tests and the AI evaluation set run in CI; a failing must-block case blocks the release |

### Success metrics

| Metric | Target | When measured |
| --- | --- | --- |
| Activation: first session logged within 7 days of sign-up | 50 percent | R1 beta |
| Week-4 retention | 25 percent | R1 beta, then each release |
| Median time to log a set | Under 8 seconds | R1 |
| Time-box workout started after generation | 60 percent | R1 |
| Session data-loss incidents | 0 | Always |
| Coach plans accepted with no or small edits | 70 percent | R2 |
| Safety evaluation must-block pass rate | 100 percent | Every AI change |
| Flagged pain events that led to a lowered load or a referral message | 100 percent | R3 |
| Export and delete completed within 2 minutes of user effort | 100 percent | R1 |
| User-reported trust in the coach (5-point survey) | 4.0 or higher | R2 beta |

### Added metrics for injuries, rehab and photos

| Metric | Target | When measured |
| --- | --- | --- |
| Injury logged in under 2 minutes | 80 percent of tests | R1 |
| Blocked exercises appearing in generated plans | 0 | Always |
| Weekly check-ins completed in at least 2 of the first 3 weeks | 50 percent of beta users | R1 |
| Photo opt-in among check-in users | Tracked, no target, so users are not pushed | R1 |
| Photo deletion requests completed (including backups) within 30 days | 100 percent | Always |
| Rehab adherence: 3 or more rehab sessions a week for 3 weeks | 70 percent of rehab users | R3 |
| Pain rises that triggered a step-back or referral message | 100 percent | R3 |
| Flare-ups per 100 rehab user-weeks | Falling each quarter | R3 onward |

## 10. Risks and open questions

The biggest risks are people and content, not code: finding a physiotherapist reviewer, producing exercise media, standing out from plain set loggers, and keeping AI cost bounded.

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| No clinician agrees to review rehab content | Medium | High | Delay R3; ship restriction-aware workouts and the Share with my physio export without rehab claims |
| Exercise media is too costly or slow to produce | High | Medium | Launch with 150 exercises, simple filmed clips and openly licensed sources with checked licences |
| The app is seen as another set logger | Medium | High | Lead with time-box, substitution, explainable coach and safety; measure activation of these features in the beta |
| AI cost grows faster than free usage can support | Medium | High | Quotas, caching, small models for simple tasks, optional Pro tier, budget cut-off |
| A user is harmed by following generated advice | Low | Very high | Rules engine, safety routing, clear disclaimers, evaluation harness, incident process and quick rollback |
| Data breach of health records | Low | Very high | Encryption, minimal data, audit logs, access control, breach runbook, penetration test |
| Scope creep | High | High | Release gates in section 5; any new feature must replace one of equal size |
| Users abandon after the first weeks | High | High | Programs with progress, weekly review, forgiving streaks, user-controlled reminders |

### Added risks for injuries, rehab and photos

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Physio protocols take longer to author and review than the code | High | High | Start content in week 1, launch 2 areas first, add the rest as reviewed |
| Users treat rehab as treatment and delay seeing a clinician | Medium | High | Disclaimers on every rehab screen, red-flag pathways, clear see-a-clinician criteria, step-back on rising pain |
| Injury records go stale and rules are wrong | Medium | Medium | Weekly prompts, 4-week check-ins, visible active injuries on the dashboard |
| Photo leak or misuse | Low | Very high | Encryption, signed expiring links, no sharing, device-side blur, deletion tools, penetration test |
| Weight and photos harm body image | Medium | High | Opt-in, healthy-mindset mode, no AI judgement of bodies, pause without losing history |
| Regulators treat rehab guidance as medical advice | Medium | High | Legal review, wellness wording, reviewed content only, no diagnosis |

### Open questions

- [ ] Who is the clinical advisor, and what is their scope and time commitment?
- [ ] Is the app free forever, or free core with an optional paid tier, and what funds the AI and hosting?
- [ ] Is the launch audience only India, and which languages come first after English and Hindi?
- [ ] Under-18 users: blocked in v1, or supported with parental consent?
- [ ] Who films or sources the first 150 exercise clips, and under what licence?
- [ ] Name and brand: has Fitness Hub been checked for conflicts?
- [ ] Will you build the website yourself or with a team, and what is the target date for the private beta?

* [ ] Which 4 injury areas launch first, based on your own needs and on what beta users report?
* [ ] Who authors and reviews the rehab protocols (your physiotherapist or a partner clinic), and how are they credited or paid?
* [ ] Should a physiotherapist later get a read-only link to a user's injury log and sessions?

**Next step.** Once the open questions are answered, the next artefacts are the screen-by-screen wireframes for R1 and the database schema; both can be generated from sections 6 and 8.
