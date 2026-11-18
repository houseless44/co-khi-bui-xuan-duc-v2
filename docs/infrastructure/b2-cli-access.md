# B2 — local provisioning access

Owner chose CLI login plus a provisioning database connection on18/11/2026. Supabase CLI3.2.0 is installed under ignored `.cache/supabase-cli`, with lifecycle scripts disabled and its own lockfile. Runtime package.json/package-lock.json are unchanged. `--version` and `login --help` ran successfully; npm audit for this tooling reported zero known vulnerabilities.

Run in a PowerShell terminal opened at V2, interacting with the browser/token prompt directly:

```powershell
$env:SUPABASE_HOME = Join-Path (Get-Location) '.cache/supabase-home'
node .cache/supabase-cli/node_modules/supabase/dist/supabase.js login --name v2-b2 --agent no
```

Do not send login URLs containing authentication material, tokens, verification codes or passwords into chat. CLI documentation says login uses OS credential storage where available, with fallback under SUPABASE_HOME. The explicit home above isolates fallback files inside ignored V2 cache. Do not change global configuration or reuse another application's credentials. CLI login alone does not approve a migration or prove database provisioning rights.

Create `.env.b2-provisioning.local` in V2 using a local editor; `.env.*` is already ignored. Keep it separate from website `.env.local`:

```dotenv
B2_PROVISION_DATABASE_URL=<connection-string-for-dacs2-contact-test-provisioning-only>
B2_ADMIN_PASSWORD=<password-of-the-existing-designated-Supabase-Auth-admin>
B2_MEDIA_READER_EMAIL=<separate-owner-controlled-infrastructure-identity>
```

Get the connection string from the selected project's Connect dialog. Enter its password locally and encode reserved URI characters correctly. Use direct or session-mode connection, not transaction pooling, for migration/session ownership operations; verify TLS and role independently before using it. If no valid provisioning connection is available, report that prerequisite rather than borrowing V1 credentials or creating roles manually. Provisioning credentials never become website runtime credentials. Reader password and runtime keys can be generated locally after the approved identity/resource plan is finalized.

Codex must first map the authenticated project's name/reference to the configured fingerprint, inspect authority and collision/V1 metadata read-only, and complete the final manifest. Only after Owner approves that exact artifact/target may any hosted write occur. Never run `db reset`, automatic `db push`, shared Auth configuration changes or resource deletion as part of login/setup.

Sources checked18/11/2026: [Supabase CLI login](https://supabase.com/docs/reference/cli/supabase-login), [database connections](https://supabase.com/docs/guides/database/connecting-to-postgres). Installed CLI help was checked as well; CLI3.2.0's `db query --read-only` is available for read-only hosted queries, subject to authenticated permissions.
