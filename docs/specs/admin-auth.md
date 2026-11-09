# SPEC — admin-auth
Status: Owner approved scope/behaviors and AUTH-01–AUTH-09.

## Objective / boundary
One designated pre-provisioned admin; no signup/multi-role. Own identity/session/permission results, not CMS rules. Depends design-system.
Backend checks every protected read/mutation, direct URL/API without rights returns no private data. Pending verification never flashes private content.
Generic invalid-login error; bounded attempts/backoff. Invalid/expired/unverifiable session fails closed. Expiry while editing never publishes/reports success; handle unsaved work.
Logout revokes app session and clears private UI/cache. Provider failure blocks admin safely without unnecessarily stopping independent public functionality.
No secrets in source/log/error. Test fake identity, expired sessions, brute force, direct backend access, logout/back navigation, CSRF/XSS boundaries.

## Architecture / verification
ADR specifies server opaque-cookie session/preferred SupabaseAuth/protected provider tokens/refresh coordination. Approved starting thresholds are not live validation.
AUTH-01–09 in ../acceptance-matrix.md incorporated. Actual provider/backend/browser evidence needed; mock only contract.
Open: Auth settings/bootstrap/recovery/refresh/shared-project effects need B1 evidence/B2 writes. No account creation underA/B1. Unsaved editor handling must not leak into shared browser storage.

