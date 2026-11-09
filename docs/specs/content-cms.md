# SPEC — content-cms
Status: Owner approved scope/behaviors and CMS-01–CMS-11.

## Objective / boundary
Admin services/illustrative works/classification, drafts/revisions/publication/visibility/trash. Depends auth/design-system; no contact submission or OpenAI calls.

## Lifecycle
Create→Draft; save→working copy only; explicit publish→validated consistent publication; editing published content leaves active revision intact until publish success.
Hide removes public visibility, retains management list. Trash confirmed, recoverable; restore→Draft, publish again explicitly. No permanent-delete UI.
Status/revision/trash distinct. Check server rights and version for save/publish; detect two-tab conflicts, never silent overwrite.
Only valid current published content through lists/direct URLs/data. Chat gets services only, no works/drafts/trash. Cache cannot decide eligibility alone.

## Content / media / errors
No invented price/warranty/capability. Works remain illustrative; content/images/classification editable. Media error fallback. Hero videoCMS not added.
Contact snapshots survive CMS changes. Cover lost connection/unknown write result/expired session/invalid data/media/concurrent editing/unsaved navigation; no false success.

## Acceptance / pending
CMS-01–11 in ../acceptance-matrix.md incorporated. Prove server permission/public-private/browser flows.
Schema/locking/migration/media policies/cache/retention revision design pending; SQL draft allowedA, execution requiresB2.

