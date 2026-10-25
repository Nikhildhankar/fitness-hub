# API and database conventions. Source of truth: api/openapi.yaml and db/schema.sql

## API
- Base path `/api/v1`. JSON only. ISO 8601 UTC timestamps. UUID ids. Cursor pagination `?cursor=&limit=` (limit max 100; response `{ items, nextCursor }`).
- Auth: session cookie plus `X-CSRF-Token` header on `POST`, `PUT`, `PATCH`, `DELETE`. Public routes are only the ones with `security: []` in the OpenAPI file.
- Writes used by the offline queue require `Idempotency-Key` (UUID) and accept a client-generated `clientId` (UUIDv7). Replays return the original response.
- Error body: `{ "code": "string", "message": "string", "requestId": "string", "details": [...] }`. Codes are stable and listed in `components.schemas.ErrorCode`.
- Status codes: 200/201/202 (async), 204 no body, 400 validation, 401 unauthenticated, 403 role or consent missing, 404 not found or not yours, 409 conflict, 413, 415, 422 rule violation (for example a blocked exercise), 429 rate limited.
- Long jobs (export, deletion, PDF) return 202 with a job resource and status endpoint.
- Never add an endpoint or field without updating `api/openapi.yaml` first; run `pnpm contract` before finishing.

## Consent gates (return 403 `consent_required` with the consent type)
photos, health_data (injuries, symptoms, health profile), ai_coach (coach routes), ai_context sources (per source), reminders, media_upload.

## Database
- Source of truth `db/schema.sql`; changes go through new migrations, never edits to applied ones.
- Every sensitive table has `user_id`, RLS enabled and forced, and policies using `current_setting('app.user_id')::uuid`.
- Encrypted columns are `bytea` with `*_enc`, `*_nonce`, `*_key_id` triplets or one `jsonb` envelope; plaintext copies are forbidden.
- Soft delete is only for the 7-day account-deletion grace window; otherwise hard delete. Photos and media are hard deleted.
- Append-only tables (`consent_ledger`, `audit_log`, `injury_update`, `safety_event`) have no UPDATE or DELETE grants for the app role.
- Index every foreign key and every filter used by list endpoints; add `(user_id, created_at desc)` indexes on timeline tables.
- Seeds contain only taxonomy and non-clinical demo data. No rule rows or rehab content in seeds.
