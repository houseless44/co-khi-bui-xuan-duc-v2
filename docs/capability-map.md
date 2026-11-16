# Capability Map — đã duyệt

| Module | Responsibility | Depends on |
|---|---|---|
| design-system | Tokens/components/layout/states/responsive/a11y/media | — |
| admin-auth | One admin/login/logout/session/server permissions | design-system |
| content-cms | Services/works/classification/revision/publication/trash | admin-auth, design-system |
| contact-requests | Form/validation/snapshot/idempotency/status management | content-cms, admin-auth, design-system |
| public-site | Six public page types/CMS content/video/contact integration | content-cms, contact-requests, design-system |
| chat-assistant | Published-service consulting/form handoff/budget/fallback | content-cms, contact-requests, design-system |
| project-evidence | Report/slides/speech/traceability/evidence/demo | Receives module outputs continuously |

Dependencies are contracts, not whole-module completion gates. Public widget composed at app boundary to avoid circular dependency.
Order approved:1 infrastructure/reference/SEO/video survey;2 DS/auth/CMS contracts;3 service publish→public→valid form→admin status vertical slice;4 works/revisions/trash/pages/media;5 chat mock→form→realAI onlyB4;6 regression/evidence/demo. Tests/docs continuous.
[Specs](specs/README.md) and [architecture](decisions/0001-architecture.md) provide boundaries.

## M2 extension
Owner approved article library/CMS within content-cms/public-site, with evidence in project-evidence. Original seven module boundaries and75 criteria remain. Articles never feed service chatbot knowledge. See [M2 contract](specs/editorial-m2.md).
