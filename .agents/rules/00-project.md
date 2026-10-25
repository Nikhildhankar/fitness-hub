# Project rules: Fitness Hub

## Scope
- Build only what `docs/PRD.md` lists for the current release. Do not add features, tables or endpoints that are not in the PRD, OpenAPI file or schema without asking.
- Nutrition (food, calories, macros, recipes, meal plans) is permanently out of scope for v1.
- Under-18 users are blocked in v1.

## Code conventions
- TypeScript strict mode, no `any` without a comment explaining why. No default exports except React pages.
- Validate every request and every environment variable with Zod. Types come from `packages/shared`, generated from `api/openapi.yaml`.
- Pure logic (classification, generators, progression, phase machine) lives in `packages/rules` with no database, network or clock access; pass time and randomness in as parameters.
- Database access only through repository functions that require `userId`. Use parameterised queries through Kysely. No string-built SQL.
- Dates are stored in UTC (`timestamptz`) with the user's IANA time zone kept in the profile. Week start is a user setting.
- IDs are UUID (v7 for client-generated ids).
- Errors use the single error format in `api/openapi.yaml` (`code`, `message`, `requestId`, optional `details`). Never return stack traces.
- Logging uses the allowlist logger only. Never log request bodies, tokens, emails, injuries, symptoms, photos, DOB or AI prompts.

## Testing
- Vitest for unit tests, Supertest for API tests, Playwright for end-to-end and accessibility checks.
- Required tests: rules engine fixtures and property tests; an IDOR test per id-bearing endpoint; auth abuse tests; offline sync chaos test; safety evaluation and prompt-injection suites; OpenAPI contract tests.
- A failing safety or authorisation test blocks the task. Do not skip or loosen tests to pass.

## UI
- Mobile first from 360 px, keyboard operable, WCAG 2.2 AA, no inline scripts or styles that would break the CSP.
- All user-visible text goes through the translation layer. Plain, calm language for health topics; no alarming or shaming wording about weight or body.
- Every health guidance screen carries the short notice defined in `content/copy/disclaimers.yaml`.
- Never display or request photos, weight or measurements unless the user has opted in; respect mindset mode.

## When unsure
Prefer the more conservative, safer behaviour. If the spec is silent on something that affects safety, security or privacy, stop and ask the owner.
