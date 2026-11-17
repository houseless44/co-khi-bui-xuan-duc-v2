# Local durable Auth orchestration

Date: 17/11/2026. Authority A only; no configured-target Auth traffic, accounts,
migrations, environment loading or route activation.

`src/lib/durable-auth-service.ts` composes the existing durable session primitives
with an injected connection runner, encryption keyring, HMAC limiter keys and
bound-subject stateless provider. Construction performs no I/O. Existing website
routes continue using their existing runtime.

- Login atomically reserves both account and trusted-client limiter counters before
  provider password HTTP. Only verified provider subjects create allowlisted sessions.
  A database-create failure triggers one local provider cleanup attempt; no replay.
- Verification decrypts only under a valid locked app session. An active refresh
  lease cannot lend possibly rotated credentials. Provider tokens within 60 seconds
  of expiry use the existing fenced refresh operation; the envelope is read again
  afterward. Provider `getUser` runs outside the database lease, checks the stored
  provider subject, then app permission/optional CSRF is checked and touched again
  after HTTP. Its DTO contains exactly `adminId` and `csrfToken`.
- Logout checks required CSRF, obtains cleanup credentials if safe, commits app
  revocation, and only then attempts local provider signout. An in-progress refresh
  or unavailable envelope cannot prevent that local revocation. Its cleanup status
  is internal server information; a future route must clear its cookie and construct
  its own public response. Provider cleanup never restores the app session.

The provider HTTP contract follows the already-recorded [Supabase password
sign-in](https://supabase.com/docs/reference/javascript/auth-signinwithpassword),
[verified getUser](https://supabase.com/docs/reference/javascript/auth-getuser),
[session refresh semantics](https://supabase.com/docs/guides/auth/sessions) and
[local signout/server guidance](https://supabase.com/docs/guides/auth/server-side/advanced-guide).
The pinned local Supabase SDK and `auth-provider-http.ts` supply provider path/body
details; this slice adds no SDK client or network activation.

Evidence: `tests/unit/durable-auth-service.test.ts` uses actual disposable PGlite
schema/transactions with an injected fake provider, asserting no provider operation
runs during a transaction or connection lease. Cases cover limiter ordering/exhaustion,
safe DTOs, create cleanup, rotated refresh credentials, ambiguous refresh failure,
late refresh after revoke, logout during getUser, expired sessions, subject mismatch,
missing envelope keys, active refresh leases and CSRF/logout cleanup failure.
PGlite does not prove PostgreSQL multi-connection lock scheduling, live provider
compatibility, cookie/origin integration, deployment or target permissions. These
gates remain pending and B2–B5 remain ungranted.

Local verification on 17/11/2026: focused service and durable-session suites
**25/25 PASS** (12 service cases); `npm.cmd run typecheck` **PASS**; scoped ESLint
on the service, session primitive and new suite **PASS**. Initial service-suite RED
was observed before implementation. The active-refresh logout regression also
failed before the local-revoke fallback was added. No live evidence is claimed.
