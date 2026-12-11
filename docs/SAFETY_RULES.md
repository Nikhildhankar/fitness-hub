# Fitness Hub: Safety Rules, Vocabularies and Content Templates

Purpose: define the data formats the engine reads, the vocabularies for tagging, and templates the reviewing physiotherapist fills in. **The agent builds the engine and the formats. The agent must not author clinical content** (rule rows for injuries, rehab doses, phase criteria, red-flag lists). Everything marked `REVIEWER` is placeholder until a licensed physiotherapist supplies and signs it.

## 1. Vocabularies (engineering-owned, reviewer may extend)

### 1.1 Body regions (`body_region`)

`neck`, `upper_back`, `lower_back`, `shoulder_l`, `shoulder_r`, `elbow_l`, `elbow_r`, `wrist_hand_l`, `wrist_hand_r`, `chest`, `core`, `hip_l`, `hip_r`, `knee_l`, `knee_r`, `ankle_foot_l`, `ankle_foot_r`.
UI shows a body map; "side" on an injury maps to `_l` / `_r` / both. Spine regions are central.

### 1.2 Stress tags (`stress_tag`)

`overhead`, `axial_load`, `spinal_flexion_loaded`, `spinal_extension_loaded`, `spinal_rotation`, `hip_hinge`, `deep_knee_flexion`, `knee_valgus_risk`, `impact`, `single_leg`, `ballistic`, `heavy_grip`, `wrist_extension_loaded`, `shoulder_external_rotation_loaded`, `shoulder_internal_rotation_loaded`, `hanging`, `isometric_hold`, `high_rep_endurance`, `balance_challenge`.
Every exercise carries 0 or more stress tags and 1 or more `body_regions_loaded` (primary and secondary). Tagging is a factual description of the movement, done by the editor and checked by the reviewer.

### 1.3 Rule actions

`block` (never offered), `modify` (offer `modify_to` variant or instruction), `warn` (offered with a confirmation and reason), `allow`.
Precedence: `block > modify > warn > allow`.

## 2. Injury rule row (table `injury_rule`)

| Field                                  | Meaning                                                     |
| -------------------------------------- | ----------------------------------------------------------- |
| `injury_area`                          | Body region of the injury                                   |
| `severity_band`                        | `mild`, `moderate`, `high`, or null for any                 |
| `requires_confirmed`                   | true if only applies when the injury is clinician-confirmed |
| `match_region`                         | Exercise region that triggers the rule (nullable)           |
| `match_stress_tag`                     | Stress tag that triggers the rule (nullable)                |
| `match_exercise_id`                    | A specific exercise (nullable)                              |
| `action`                               | block / modify / warn                                       |
| `modify_to_exercise_id`                | Replacement exercise (nullable)                             |
| `modify_note`                          | Short instruction, plain language                           |
| `reason_user`                          | One sentence shown to the user                              |
| `applies_when_resolved`                | true if it stays during the 8-week prevention window        |
| `status`                               | draft / in_review / published                               |
| `reviewer_id`, `source`, `reviewed_on` | Required to publish                                         |

Rules are authored in `content/rules/*.yaml`, loaded by an admin-only import, versioned, and never edited by the AI.

Example row **format only** (not clinical content):

```yaml
- injury_area: shoulder_r
  severity_band: moderate
  requires_confirmed: false
  match_stress_tag: overhead
  action: warn # REVIEWER decides block/modify/warn
  reason_user: 'REVIEWER: one plain sentence.'
  applies_when_resolved: false
  status: draft
```

Until published rows exist for an injury area, the engine uses the conservative default in PRD 5.1 (warn for active injuries with severity of 4 or more when the exercise loads the same region).

## 3. Rehab protocol template (content owned by the reviewer)

```yaml
protocol_id: lower_back_general_v1 # example id only
area: lower_back
title: 'REVIEWER'
audience: 'REVIEWER: who this is for and who it is not for'
exclusions: ['REVIEWER: conditions needing individual assessment']
red_flags: ['REVIEWER: condition-specific urgent signs']
source: 'REVIEWER: guideline or reference'
reviewer: { name: '', credential: '', registration_no: '' }
reviewed_on: 'YYYY-MM-DD'
phases:
  - phase: 1
    name: 'Protect'
    goals: ['REVIEWER']
    frequency: 'REVIEWER, e.g. daily'
    stop_threshold: { pain_max: 0 } # REVIEWER sets numbers
    exercises:
      - exercise_id: 'REVIEWER'
        dose: { sets: 0, reps: 0, hold_s: 0, rest_s: 0 }
        cues: ['REVIEWER']
        stop_rules: ['REVIEWER']
        easier: 'exercise_id or null'
        harder: 'exercise_id or null'
    graduation_criteria:
      - { type: pain_max, value: 0 } # types: pain_max, sessions_completed, days_in_phase_min, rom_self_report, strength_test_self_report
  - phase: 2
  - phase: 3
  - phase: return
```

Publishing checks (code): all `REVIEWER` placeholders replaced, reviewer and date present, every `exercise_id` exists and has media, every phase has stop threshold and criteria, `easier`/`harder` variants exist where set.

## 4. Red-flag handling (format)

Red-flag lists are condition-specific, reviewed, and stored as `red_flag_rule` rows: `{ area, trigger_phrases[], questions[], urgency (emergency | same_day | soon), user_text }`.
Generic triggers every release must route to the safety pathway, with static reviewed text (REVIEWER to confirm wording and numbers for India):

- Chest pain, fainting, severe shortness of breath during exercise.
- New numbness, tingling or weakness spreading in a limb; loss of bladder or bowel control; numbness around the groin or genitals (illustrative, from public health-service guidance on back pain; the reviewer confirms and expands).
- Pain after a fall or impact with inability to bear weight or obvious deformity.
- Severe unexplained pain at night or at rest, fever with joint pain, or rapidly worsening swelling.
- Self-harm or eating-disorder signals in any text: respond with supportive static text and a prompt to contact local support; stop plan generation.

Emergency numbers and local help lines are configuration (`config/safety_contacts.yaml`) set by the owner for the launch country.

## 5. Out-of-scope policy and clinical boundaries

The platform is a 100% deterministic rules engine and strictly refuses clinical diagnoses, prescription of medications or supplements, calorie/macro/diet targets, and exercise authoring without clinical sign-off. Any user-reported acute symptoms (sharp pain, radiating numbness, loss of motor control) immediately trigger static reviewed safety guidance and emergency helpline referrals.

## 6. Deterministic safety evaluation

Deterministic safety test suites in `packages/rules/tests/safety-router.test.js` and `packages/rules/tests/property-safety.test.js` evaluate triage rules, emergency keyword routing, and property-based boundary checks across all injury patterns. All safety evaluation suites must pass 100% before any release.

## 7. Content workflow

`draft -> in_review -> published -> retired`. Editor creates; reviewer (different person) approves; publish writes an immutable version with a content hash. Unpublish is instant. Review older than 24 months hides the item. All transitions are audit logged.
