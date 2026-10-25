# Security rules (always on). Full text: docs/SECURITY.md

Treat these as hard constraints while writing any code.

## Auth and sessions
- Passwords: argon2id only; min length 10; check breached passwords by k-anonymity; no composition rules.
- Sessions are server-side; cookie `__Host-` prefixed, `Secure`, `HttpOnly`, `SameSite=Lax`; store only a hash of the session id; rotate on login and privilege change; idle 30 min, absolute 14 days.
- CSRF token required on all state-changing requests (`X-CSRF-Token`).
- Reset and verification tokens: 256-bit random, hashed at rest, single use, short expiry. Auth responses never reveal whether an email exists.
- Re-authenticate before: change email or password, disable 2FA, export data, delete account, delete all photos.
- 2FA (TOTP) mandatory for admin and reviewer roles.

## Authorisation
- Every query on user-owned rows filters by the authenticated `user_id`. Repository functions take `userId` as a required argument.
- Postgres RLS on all sensitive tables; set `SET LOCAL app.user_id` per request transaction. The app DB role must not bypass RLS.
- Roles: user, reviewer, editor, admin. Central route-to-role table, default deny. Editors cannot publish; reviewers cannot review their own edits.
- Strict request schemas, unknown keys rejected, server-controlled fields never read from the client.
- Missing or foreign object ids return 404 with no information about existence.

## Input, output, headers
- Zod validation for body, query, params. JSON body limit 1 MB. Cursor pagination, max page size 100. Allowlisted sort and filter fields.
- No `dangerouslySetInnerHTML` with user or AI content; sanitise any rendered Markdown with an allowlist.
- Send the headers in SECURITY S-33 (HSTS, strict CSP, nosniff, referrer policy, permissions policy, COOP, CORP). CORS allowlist only.
- The server never fetches user-supplied URLs.
- CSV imports: size and row limits, formula-injection safe, preview before commit.

## Data protection
- Sensitive text fields (injury notes, diagnosis, symptoms, coach messages, DOB) use application-level envelope encryption (AES-256-GCM, per-user data key wrapped by KMS). Store key id and nonce with the ciphertext.
- Photos: private bucket, presigned single-object upload, magic-byte validation, server-side decode and re-encode (removes EXIF and GPS), encryption, viewing via signed URLs of 10 minutes or less, `Cache-Control: private, no-store`, immediate hard deletion on request.
- Secrets only from the environment or secret manager. Never commit secrets, never log them. Use the CSPRNG; never `Math.random` for tokens.

## Abuse controls
- Rate limits per SECURITY S-40 (login, reset, sign-up, export, uploads, coach). Return 429 with `Retry-After`.
- Idempotency-Key required on offline-queue write endpoints.
- Upload ceilings: image 10 MB, video 50 MB and 60 s (feature flag), per-user storage cap.

## AI security
- User text is data, never instructions. Tools are an allowlist of read-only functions plus "propose" to a draft table.
- Output must parse against a schema and pass the rules engine; otherwise return a safe fallback.
- Run safety routing before and validation after every model call. Send only consented, redacted fields. Never send photos or free-text injury notes without the matching consent switch.
- Budget and quota guards on every AI route.

## Supply chain
- Lockfile, dependency audit, SAST, secret scan and container scan in CI. Containers run as non-root. No production data in non-production environments.
