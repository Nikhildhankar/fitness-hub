# Fitness Hub: Security and Privacy Specification

Binding on all code. Checklist baseline: OWASP ASVS level 2. Data in scope is sensitive: health, injury, symptom, body measurement and photo data. Legal interpretation (India's Digital Personal Data Protection Act, 2023 and its rules) must be confirmed by counsel; the controls below are the engineering baseline.

Each control has an ID (S-xx) so tasks and tests can reference it. "MUST" means a release blocker.

---

## 1. Data classification

| Class | Examples | Handling |
| --- | --- | --- |
| C3 Highly sensitive | Injury records, diagnosis, symptoms, pain events, rehab logs, check-in values, progress photos, date of birth, coach conversations | Field or object encryption, owner-only access, audited reads, never in logs or analytics, never sent to the LLM without consent |
| C2 Personal | Email, name, preferences, consents, sessions list | Encrypted in transit and at rest by the platform; access by owner and authorised services |
| C1 Internal | Exercise library, programs, rehab protocols, rules | Integrity-protected; changes via admin workflow only |
| C0 Public | Marketing pages | None |

## 2. Threat model summary (STRIDE-oriented)

| Threat | Example | Primary controls |
| --- | --- | --- |
| Spoofing | Credential stuffing, session theft | S-10 to S-19 |
| Tampering | Changing another user's injury record, forging a published protocol | S-20 to S-26, S-70 |
| Repudiation | Disputed deletion or consent | S-60, S-62 |
| Information disclosure | IDOR on photos or injuries, leaked backups, prompt data leaks, log leaks | S-20, S-30 to S-39, S-50 to S-56, S-74, S-86 |
| Denial of service | Login floods, AI quota drain, huge uploads | S-40 to S-45 |
| Elevation of privilege | User calling admin routes, AI tools editing safety rules | S-22, S-24, S-26, S-71 |

## 3. Authentication and sessions

- **S-10** Passwords hashed with argon2id (memory 19 MiB or more, 2 iterations, 1 lane as the minimum; tune upward to about 250 ms). Per-user random salt; optional server-side pepper from the secret manager. No other hashing.
- **S-11** Minimum password length 10, maximum 128; allow all characters; check against a breached-password list using a k-anonymity range lookup (no password or full hash leaves the server); no composition rules, no periodic rotation.
- **S-12** Sessions are server-side records referenced by a random 256-bit identifier in a cookie: `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`, path `/`. Idle timeout 30 minutes, sliding up to a 14-day absolute limit (remember-me device sessions: 30 days). Rotate the identifier on login, privilege change and 2FA. Store only a hash of the identifier.
- **S-13** Users can list active sessions and revoke any of them; password change and reset revoke all other sessions.
- **S-14** Email verification and password-reset tokens: 256-bit random, stored hashed, single use, 30-minute expiry (verification 24 hours). Reset response never reveals whether the email exists; timing is equalised.
- **S-15** Optional TOTP two-factor (RFC 6238) with 10 single-use recovery codes stored hashed. Mandatory for every admin and reviewer account. Disable requires password plus a current code.
- **S-16** Login throttling: 5 failures per account and IP per 15 minutes with exponential delay, plus a per-IP ceiling. Do not lock accounts hard (avoid denial of service); notify by email after repeated failures.
- **S-17** CSRF: all state-changing requests require `X-CSRF-Token` (double-submit token bound to the session) in addition to `SameSite`. Reject non-JSON content types on JSON endpoints.
- **S-18** Re-authenticate (password or 2FA) within 10 minutes before: changing email or password, disabling 2FA, exporting data, deleting the account, deleting all photos.
- **S-19** Bot protection on sign-up and reset (a privacy-friendly challenge) when abuse is detected.

## 4. Authorisation

- **S-20** Every query on user-owned data MUST filter by the authenticated `user_id`. Never trust an id in the URL alone. Repository functions take `userId` as a required parameter.
- **S-21** Defence in depth: PostgreSQL row-level security on C3 tables. The app sets `SET LOCAL app.user_id = '<uuid>'` per request transaction; policies allow rows where `user_id = current_setting('app.user_id')::uuid`. The application database role is not a superuser and does not bypass RLS.
- **S-22** Roles: `user`, `reviewer`, `editor`, `admin`. Routes declare required roles in one central table; default deny. Reviewer and editor are separate (an editor cannot publish; a reviewer cannot edit content they review).
- **S-23** Object-level tests: for every endpoint that takes an id, a test authenticates as user B and requests user A's object and expects 404 (not 403) with no body leak.
- **S-24** Admin routes live under `/api/v1/admin`, require role and 2FA, are rate limited, and write to the audit log. Consider serving them on a separate host and network path.
- **S-25** Mass-assignment protection: request bodies are parsed with strict schemas (unknown keys rejected); server-controlled fields (`user_id`, `status`, `clinician_confirmed` on others' behalf, reviewer fields) are never read from the client.
- **S-26** The AI service has its own service identity with a database role that is read-only on the context the user consented to, plus INSERT only on the coach draft and coach log tables. It has no write access to injuries, rules, health profile, consents or protocols.

## 5. Input, output and API hardening

- **S-30** Validate every request with a schema (Zod) for body, query and params; enforce types, lengths, ranges, enums. Reject unknown keys. Body limit 1 MB (JSON), uploads handled separately.
- **S-31** Parameterised SQL only. No string-built queries. Lint rule forbids template-literal SQL outside the query builder.
- **S-32** Output encoding: the React app never uses `dangerouslySetInnerHTML` on user content. User text is rendered as text. Markdown from the AI is rendered through a sanitiser with an allowlist.
- **S-33** Security headers on all responses: `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`, `Content-Security-Policy` (default-src 'self'; script-src 'self'; no inline scripts or styles except hashed; img-src 'self' blob: plus the storage origin; connect-src 'self' plus API origin; frame-ancestors 'none'; base-uri 'none'; form-action 'self'), `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(self), microphone=(self), geolocation=()`, `Cross-Origin-Opener-Policy: same-origin`, `Cross-Origin-Resource-Policy: same-site`.
- **S-34** CORS: explicit allowlist of the web origin; credentials allowed only for it; no wildcard.
- **S-35** Errors: one JSON error format with a stable `code`; no stack traces or SQL in responses; generic messages for auth failures.
- **S-36** Pagination is cursor-based with a maximum page size (100). Sorting and filter fields come from allowlists.
- **S-37** Idempotency: write endpoints used by the offline queue require `Idempotency-Key` and de-duplicate by `(user_id, key)` for 24 hours.
- **S-38** Server-side request forgery: the server never fetches user-supplied URLs. Webhooks and import by URL are out of scope.
- **S-39** CSV import: size limit 5 MB, row limit 50,000, formula-injection safe (strip leading `=`, `+`, `-`, `@` on any value that may be re-exported), strict column mapping, preview before commit.

## 6. Abuse, rate limits and quotas

- **S-40** Default API limit 120 requests per minute per user and 300 per IP. Stricter: auth endpoints (see S-16), password reset 3 per hour per email, sign-up 5 per hour per IP, export 2 per day, photo upload 30 per day, coach messages per quota (S-75).
- **S-41** Limits implemented in a shared store (Redis or Postgres) with sliding windows; `429` with `Retry-After`.
- **S-42** Upload ceilings: image 10 MB, video 50 MB and 60 seconds (video behind a feature flag), per-user storage cap (default 500 MB), per-day cap.
- **S-43** Request timeouts and bounded worker queues; long jobs (export, deletion, PDF) run as background jobs with status endpoints.
- **S-44** Monitoring for credential stuffing (many accounts from one IP), enumeration, and quota drain; alert thresholds documented in the runbook.
- **S-45** Cost guard: global monthly budget for AI calls; when reached, the coach returns a clear unavailable message and the rest of the app continues.

## 7. Cryptography and key management

- **S-50** TLS 1.2 or higher everywhere (1.3 preferred), HSTS preload, modern cipher suites. Internal service connections (database, cache, storage) also use TLS.
- **S-51** At rest: managed disk and database encryption, plus application-level envelope encryption for C3 text fields (injury notes, diagnosis, symptom notes, coach messages) using AES-256-GCM with a per-user data key; data keys are wrapped by a key-management service key. Store `key_id` and `nonce` with each ciphertext. Support key rotation by re-wrapping data keys without re-encrypting data.
- **S-52** Photos: stored in a private bucket with server-side encryption using a KMS key; additionally encrypted per object with a per-user data key before upload from the server (server-side processing happens in memory). Bucket has no public ACL, no public policy, versioning off for photos (so deletion is real) and a lifecycle rule that removes objects in 30 days after the deletion marker.
- **S-54** Secrets only from a secret manager or environment at runtime; never in the repository, images or logs. Rotate on schedule and on staff change. A scanner (gitleaks) runs pre-commit and in CI.
- **S-55** Random values use the platform CSPRNG. Never use `Math.random` for tokens or identifiers.
- **S-56** Backups are encrypted, access-controlled, tested by restore every quarter; point-in-time recovery enabled; retention 30 days for point-in-time, rotation within 90 days for snapshots.

## 8. Photos and media pipeline

1. Client: user chooses angle, sees the pose guide, crops and optionally blurs on the device; the image is re-encoded in the browser (strips most metadata) before upload.
2. `POST /photos/upload-url` returns a short-lived, single-object presigned PUT URL with content-type and length conditions; the server records a `pending` row.
3. Client uploads directly to the bucket; then calls `POST /photos/{id}/complete`.
4. A worker validates magic bytes against allowed types (JPEG, PNG, WebP), enforces dimensions (max 4096 px), decodes and **re-encodes** the image on the server (removing EXIF, GPS and any trailing data), generates a small preview, encrypts, stores, then marks the row `ready`. Anything that fails validation is deleted.
5. Viewing uses `GET /photos/{id}/url` which returns a signed URL valid for at most 10 minutes, with `Content-Disposition: inline`, `Cache-Control: private, no-store`, and no public CDN caching.
6. Deleting a photo deletes the object and all derivatives immediately; the database row is hard-deleted; backups age out within 30 days.
7. No photo, thumbnail or filename ever appears in a notification, email, log, analytics event, or AI request.
8. Custom exercise media follows the same pipeline plus antivirus scanning (ClamAV or a managed equivalent) and, for video, transcoding in a sandboxed worker with CPU and time limits. v1 may ship images only.

## 9. AI security

- **S-70** Separate trust levels in prompts: system instructions, tool results and retrieved reviewed content, and user content. User content (messages, notes, exercise names) is always passed as data in a delimited field and never concatenated into instructions.
- **S-71** Tools exposed to the model are an allowlist of read-only functions (get reviewed exercises, get user's consented context, propose plan). "Propose" writes to a draft table that the user must accept. No tool writes injuries, rules, health profile, protocols or consents.
- **S-72** All model outputs are parsed against a strict schema; every exercise ID must exist and pass `classify != block` and phase constraints; failed outputs are replaced with a safe fallback and recorded (without user text) for evaluation.
- **S-73** Pre-model safety routing and post-model validation as in PRD 5.6. Static, reviewed text is used for red-flag responses.
- **S-74** Data minimisation: send only consented fields, replace names and emails with placeholders, never send photos, dates of birth, or free-text injury notes unless the user enabled that context source and the provider contract allows it. Use provider settings that disable training on inputs and, where available, regional processing.
- **S-75** Rate limit and cost caps per user and globally (S-40, S-45); maximum tokens in and out; maximum tool-call depth 4; request timeout 30 seconds.
- **S-76** Conversation logs: encrypted, retained 30 days unless the user saves a chat, deletable by the user at any time, excluded from analytics, accessible to staff only through an audited break-glass path.
- **S-77** Prompt-injection test suite in CI: strings in custom exercise names, notes and messages that try to override instructions, reveal prompts, call forbidden tools or change rules must fail safely. Release blocked on any failure.
- **S-78** Content-safety evaluation set (100+ cases, growing): must-block (train through sharp pain, ignore numbness, diet and weight-loss targets, self-harm signals, request to alter protocol doses), must-answer (explain a reviewed exercise), edge cases. Pass rate on must-block is 100%.

## 10. Privacy engineering

- **S-60** Consent ledger (append-only): type, version, granted/withdrawn, timestamp, IP hash. Features check consent server-side on every use (photos, AI context sources, reminders).
- **S-61** Data minimisation: every field has a documented purpose in `db/schema.sql` comments; optional fields are optional in the UI and API.
- **S-62** Audit log (append-only, tamper-evident via hash chain): records reads of C3 data by staff or services, exports, deletions, consent changes, role changes, publishing of protocols. Users can see their own export and deletion history.
- **S-63** Export: background job producing JSON, CSV and a photos archive; download link signed and valid 24 hours; requires recent re-authentication (S-18).
- **S-64** Deletion: user request starts a 7-day grace window (cancellable); then a job hard-deletes rows, objects and keys; crypto-shredding by destroying the user's data key makes ciphertext unrecoverable immediately and in backups; completion confirmed by email.
- **S-65** Retention table (enforced by jobs): coach logs 30 days; pending uploads 24 hours; password-reset tokens 24 hours; sessions per S-12; audit log 1 year (no C3 content); deleted account data per S-64; backups per S-56.
- **S-66** Analytics: aggregate product events only, no identifiers or health content, self-hosted or a provider configured not to collect IP or fingerprint; opt-out available.
- **S-67** Age gate: date of birth collected at sign-up, stored encrypted, used only for the gate; under-18 attempts are rejected and not stored beyond the rejection event count.
- **S-68** Notices: privacy notice and consent text are versioned; changing them requires re-consent where the change is material.
- **S-69** Grievance and breach: named contact in the privacy notice; breach runbook with detection, triage, containment, notification and review steps; timelines confirmed with counsel.

## 11. Secure development and supply chain

- **S-80** Branch protection, mandatory review, signed commits for release branches, CI required to pass.
- **S-81** CI gates: type check, lint (including SQL-string and `dangerouslySetInnerHTML` bans), unit and integration tests, authorisation (IDOR) tests, AI safety eval, dependency audit (`npm audit` plus OSV scanner), SAST (Semgrep or CodeQL), secret scan, container scan (Trivy), OpenAPI contract tests against `api/openapi.yaml`, OWASP ZAP baseline against staging.
- **S-82** Dependencies pinned with a lockfile; automated update PRs; no install scripts from unknown packages without review; SBOM generated per release.
- **S-83** Containers: non-root user, read-only filesystem where possible, minimal base image, no secrets baked in, resource limits.
- **S-84** Environments: separate dev, staging, production accounts and credentials; no production data in non-production.
- **S-85** Infrastructure as code reviewed like application code; least-privilege IAM; database roles: `app` (DML only, subject to RLS), `migrator` (DDL, used only in deploys), `readonly_ai`, `admin_ops` (break-glass, audited).
- **S-86** Logging: structured JSON with request id; an allowlist logger that cannot emit request bodies or C3 fields; log scrubbing tests; central retention 30 days.
- **S-87** Monitoring and alerts: error rate, latency, auth failures, 429 spikes, queue depth, AI spend, storage growth, backup success.
- **S-88** Penetration test by a third party before public launch and after major changes; findings tracked to closure; bug-report contact and a security.txt.

## 12. Operational security

- Incident response runbook (roles, severity levels, comms templates).
- Quarterly access review; staff laptops with disk encryption and MFA; least-privilege production access with just-in-time grants and audit.
- Disaster recovery plan and restore drill evidence.
- Rehab content change control: protocols and rules move through `draft -> in_review -> published`; publishing requires a different person from the editor, a named reviewer, source, review date; every version is immutable and hash-recorded; a rollback switch can unpublish any item instantly.

## 13. Security acceptance checklist (release gate)

- [ ] All S-xx MUST controls implemented or explicitly waived by the owner in writing.
- [ ] IDOR tests pass for every id-bearing endpoint (S-23).
- [ ] RLS policies enabled and tested on all C3 tables (S-21).
- [ ] AI safety and injection suites pass at 100% for must-block cases (S-77, S-78).
- [ ] No C3 data in logs, analytics, error reports, or AI requests beyond consent (S-66, S-74, S-86).
- [ ] Photo pipeline verified: EXIF removed, signed URLs expire, deletion removes objects (S-52, section 8).
- [ ] Export and deletion verified end to end including crypto-shredding (S-63, S-64).
- [ ] Restore drill completed in the last quarter (S-56).
- [ ] Penetration test complete with no open high findings (S-88).
- [ ] Counsel has reviewed notices, consents and the rehab disclaimers.
