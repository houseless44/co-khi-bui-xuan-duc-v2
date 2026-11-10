# Local checkpoint — 10/11/2026

Scope: A + completed B1 catalog survey. This is **local mock verification**, not product acceptance or live Supabase/OpenAI verification. Baseline commit: `ff8a742`; verified implementation subsequently saved as `0906431`. Build ID: `bFkexyR0b2yRzwH7f157c`.

## Environment and actual results

Windows, Node `24.8.0`, npm `11.14.0`, Next.js `16.4.5`, React `19.3.1`. Playwright `1.65.0` used installed Microsoft Edge `157.0.4341.42` (Chromium engine). Chrome DevTools MCP was unavailable; no DevTools test is claimed. Desktop browser viewport emulation is not a physical mobile device or another browser engine.

| Check | Actual result |
|---|---|
| `npm run lint` | PASS, zero warnings, including the scoped minimatch override |
| `npm run typecheck` | PASS |
| `npm test` | PASS, 79 tests in 7 files; no skipped tests |
| `npm run build` | PASS, production webpack build; all application routes dynamically rendered |
| `npm run test:e2e` | PASS, 10/10 scenarios, 45.9 seconds against production loopback server |
| Dependency install after scoped override | npm reported 0 known vulnerabilities; lifecycle scripts disabled |

The 79 unit tests and 75 approved acceptance criteria are different sets. Their counts must never be presented as acceptance completion.

Latest ten-scenario JSON: [local artifact](../../.artifacts/browser-results.json). Earlier eight-scenario JSON is retained at `.artifacts/business-eight-results.json`. Screenshots: `.artifacts/home-{320,375,768,1024,1440}.png` and `.artifacts/home-mobile-viewport.png`. Generated artifacts are ignored and intentionally absent from Git; retain the local workspace to inspect them. Full-page screenshots wait for lazy images after scrolling.

## Scenarios actually exercised

1. Unauthenticated private reads denied; forged origin denied; authenticated mutation without CSRF denied.
2. Create draft → publish → save private edit → submit contact → publish new revision → reject stale submission → trash → 404 direct URL → replay original receipt → preserve original snapshot → update status → restore Draft.
3. Roof-leak chatbot mock → editable contact form, empty name → explicit customer submission → receipt. No browser page errors in this scenario.
4. Home at 320, 375, 768, 1024, 1440 px: no document overflow; reduced-motion video has no source; axe checks; mobile menu Escape restores trigger focus.
5. Admin browser redirect/login → filter contacted requests → CMS create/save draft → separate publish confirmation → cancel trash confirmation → confirm trash → restore Draft → logout → backend private read denied and browser Back returns to login.
6. Upload validated PNG → normalized private WebP; anonymous 404 before publication → 200 after publication → 404 after hiding. Private/no-store response headers checked.
7. Services, dynamic service detail, projects, about and contact: 200, one H1, description metadata, noindex, axe checks. Missing and invalid service slugs return 404.
8. Publish a service while customer is filling the form → require explicit revision review, disable submit until review, retain entered name, then accept explicit resubmission.
9. Abort video and chat requests → poster/content/CTA remain usable → independent contact form remains available.
10. Remove authentication from the isolated browser context during editing → save rejected → login required → original published title unchanged. This tests lost-cookie behavior; timed expiry itself is tested with an injected clock in session unit tests.

Unit tests additionally cover optimistic conflicts, publication independence, monotonically increasing revisions, soft deletion/restoration, canonical idempotency, immutable snapshots, Vietnamese phones, strict input fields, session idle/absolute expiry and login limits, malformed Unicode CSRF, conservative budget reservations and image decoding limits.

## Review findings reconciled

Independent sub-agent review found six defects: Unicode CSRF producing 500; unexpected shaped errors leaking messages; accepted oversized password configuration; false/negated service matches; editable slugs breaking chat matching; unbounded chat history/UI limits conflicting with API limits. Reproduction tests or aligned UI limits were added, fixes verified. This was a sub-agent review, **not a Codex CLI review**.

Runtime integration exposed Next's internal localhost URL normalization and streamed 200 responses for unavailable services. Origin validation now checks a strict loopback Host without trusting forwarded headers. Service eligibility is checked before metadata; the global loading boundary was moved off service details and metadata streaming disabled so unavailable details return 404. See [Next CSP](https://nextjs.org/docs/app/guides/content-security-policy), [not-found status behavior](https://nextjs.org/docs/app/api-reference/file-conventions/not-found), [blocking metadata](https://nextjs.org/docs/app/api-reference/config/next-config-js/htmlLimitedBots).

Audit finding GHSA-g3hv-75wg-m249 affected minimatch in the development lint tree. Scoped override `@typescript-eslint/typescript-estree → minimatch 11.0.1` preserves other minimatch users. The caller only uses exported `minimatch(...)`; removed v11 APIs are not used there. Lint passed after the change; npm reported 0 findings. No framework downgrade or blanket force-fix. Sources: [maintainer changelog](https://github.com/isaacs/minimatch/blob/main/changelog.md), [advisory](https://github.com/advisories/GHSA-g3hv-75wg-m249).

## Limits and next work

Historical checkpoint below: content, media sizes and motion checks have subsequent updates in [content/motion refresh](content-motion-refresh-2026-11-10.md). Live limitations remain applicable.

- Domain data, sessions, counters and budget reference are single-process memory. Restart resets them. Local image files persist separately under ignored `.artifacts/local-media`; this is not Supabase Storage.
- Local admin uses unique credentials in ignored `.env.local`, never V1 secrets. Runtime is explicit mock opt-in, loopback scripts, hosted-provider guards; deployment remains unauthorized.
- Chat is deterministic mock; no model, OpenAI request, credit or billing activation. Budget ledger is not a durable/distributed cost guarantee. Broader conversation, injection, failure and real-model evaluation remains pending.
- Automated axe checks and sample keyboard interaction do not prove full WCAG 2.2 AA. Remaining: full admin/error keyboard cases, screen reader review, successful video playback/pause behavior, physical devices and other engines.
- No Core Web Vitals/performance claim: video is approximately 6.6 MB, deferred on desktop and opt-in on mobile/reduced motion. Performance profiling and closer aluminium/ceiling images remain open.
- CMS sidebar warns about unsaved edits; native browser Back coverage is limited. Expiry/recovery and concurrent multi-instance/provider behavior need further tests.
- [B1 inventory](../infrastructure/supabase-inventory.md) has explicit coverage limitations. [SQL draft](../infrastructure/v2-data-draft.md) is deny-all, unexecuted and not a deployable migration; transactional entry points and live grants remain to implement and verify.
- Report/slides/speech/demo are editable drafts. No measured 10–15 minute rehearsal, official VKU template, completed final report or user study is claimed.

No V1 writes, live database/Auth/Storage changes, hosting deployment or paid AI calls were performed.

Local credential scan found zero matches across 102 source/test/config/document files; credential values were not printed. Four upstream reference SHA-256 hashes verified. `npm audit --offline --json` using the freshly populated registry cache reported zero findings; this is a point-in-time advisory check, not a guarantee against unknown vulnerabilities.
