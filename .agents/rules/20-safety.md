# Health safety rules (always on). Full text: docs/SAFETY_RULES.md and docs/PRD.md section 5

## You build the engine; a physiotherapist supplies the clinical content
- Do not write injury rule rows, rehab doses, phase criteria, red-flag lists, stop thresholds or "who this is not for" text. Use `REVIEWER` placeholders and make publishing impossible while any remain.
- Content publishes only with reviewer name, credential, source and review date. Content past 24 months since review is hidden.
- Do not copy protocols, images, videos or descriptions from other products or sites. Content must be original or licensed, with the licence recorded in `media_asset`.

## Behaviour that must hold in code
1. **Skip and modify:** `classify()` returns block, modify, warn or allow per PRD 5.1. Blocked exercises are never offered by the library, builder, programs, time-box generator, substitution, rehab, or the coach. A saved plan item that becomes blocked is marked and must be replaced before the session starts.
2. **Conservative defaults:** unknown severity counts as high; the default rehab start is the most conservative phase; when data is missing, choose the safer option.
3. **No auto-advance:** a rehab phase advances only when every criterion is met and the user confirms. Rising pain or Flare-up steps back one phase.
4. **Clinician wins:** a clinician-entered stage or protocol overrides app content and is never edited by the app or the AI.
5. **Red flags:** route to the safety pathway with static reviewed text, stop plan generation, require acknowledgement. Never ask the model to judge whether something is an emergency.
6. **Pain button** is available in every session and rehab screen and is never hidden behind menus.
7. **Custom and user-entered exercises** are `unverified`, excluded from AI suggestions, substitution and rehab.
8. **Overrides:** warn-level can be overridden with confirmation and a log entry; block-level only by editing the injury record, which is logged.

## AI behaviour that must hold
- The model never diagnoses, never invents exercises, never sets or changes doses outside protocol ranges, never edits injuries, rules, health profile or consents.
- The model may: explain reviewed content, choose easier, same or harder variants inside the current phase, propose schedules from approved exercise ids, summarise numeric trends.
- Refuse and redirect (static reviewed templates): diagnosis, medication or supplement advice, calorie or weight-loss diet targets, meal plans, training through sharp pain or numbness, physique judgement from photos.
- Every plan item references an approved exercise id and the rule version that allowed it. Every suggestion shows why and can be changed.

## Photos and weight
- Opt-in only, separate consent, off by default, private, never analysed by AI for body shape or body fat, never shared by link, deletable at any time. Honour mindset mode: hide numbers and prompts.

## Wording
- General guidance, not personal medical advice; see a clinician if symptoms persist or worsen. Never claim "treats", "cures", "diagnoses" or "clinically proven" unless counsel approves the exact wording.
