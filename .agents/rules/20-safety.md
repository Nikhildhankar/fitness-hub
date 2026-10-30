# Health safety rules (always on). Full text: docs/SAFETY_RULES.md and docs/PRD.md section 5

## You build the engine; a physiotherapist supplies the clinical content
- Do not write injury rule rows, rehab doses, phase criteria, red-flag lists, stop thresholds or "who this is not for" text. Use `REVIEWER` placeholders and make publishing impossible while any remain.
- Content publishes only with reviewer name, credential, source and review date. Content past 24 months since review is hidden.
- Do not copy protocols, images, videos or descriptions from other products or sites. Content must be original or licensed, with the licence recorded in `media_asset`.

## Behaviour that must hold in code
1. **Skip and modify:** `classify()` returns block, modify, warn or allow per PRD 5.1. Blocked exercises are never offered by the library, builder, programs, time-box generator, substitution, or rehab. A saved plan item that becomes blocked is marked and must be replaced before the session starts.
2. **Conservative defaults:** unknown severity counts as high; the default rehab start is the most conservative phase; when data is missing, choose the safer option.
3. **No auto-advance:** a rehab phase advances only when every criterion is met and the user confirms. Rising pain or Flare-up steps back one phase.
4. **Clinician wins:** a clinician-entered stage or protocol overrides app content and is never edited by the app.
5. **Red flags:** route to the safety pathway with static reviewed text, stop plan generation, require acknowledgement. Never judge emergencies probabilistically.
6. **Pain button** is available in every session and rehab screen and is never hidden behind menus.
7. **Custom and user-entered exercises** are `unverified`, excluded from substitution, programs, and rehab.
8. **Overrides:** warn-level can be overridden with confirmation and a log entry; block-level only by editing the injury record, which is logged.

## Deterministic plan and suggestion behaviour
- Zero AI/LLM generation: plan generation, substitutions, and volume recommendations execute purely via deterministic rules and research-based protocols.
- Every plan item references an approved exercise id and the rule version that allowed it. Every modification shows the plain clinical reason why.

## Photos and weight
- Opt-in only, separate consent, off by default, private, never analysed for body shape or body fat, never shared by link, deletable at any time. Honour mindset mode: hide numbers and prompts.

## Wording
- General guidance, not personal medical advice; see a clinician if symptoms persist or worsen. Never claim "treats", "cures", "diagnoses" or "clinically proven" unless counsel approves the exact wording.
