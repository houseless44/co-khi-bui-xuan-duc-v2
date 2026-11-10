# Supabase R01 read-only metadata inventory

Executed: 2026-11-09T14:41:38.550Z. Outcome: **completed**.

Authority: Owner A+B1 continuation; one successful configured connection in this run after an earlier sandbox attempt failed with sanitized EACCES. No role elevation; verified existing CA and explicit BEGIN READ ONLY. Client connection/query timeouts were configured. Queries address pg_catalog metadata only; no customer/contact, auth-user, storage-file, or migration-history rows were read. No DDL, migrations, Auth HTTP, business functions, or V1 filesystem writes. Transaction rolled back and connection closed.

Project fingerprint is a SHA-256 prefix of the internally compared configured project reference, not the reference itself. SQL confirms database/role identity; project identity is inferred from the configured TLS-verified endpoint and internal reference consistency, not an independent dashboard attestation. Catalog visibility does not imply application-data access. Lists are capped at 2,001 metadata rows per query; a list reaching that cap is incomplete.

## Observed findings and limitations

- Live database `postgres`, current and session role `contact_writer`, PostgreSQL 17.11; `transaction_read_only=on`. Runtime role has no superuser, create-role, create-database, replication, or bypass-RLS flag.
- `public.contact_requests` has exactly seven columns: `id`, `name`, `phone`, `service_slug`, `message`, `status`, `created_at`. Its owner is `postgres`; RLS and FORCE RLS are enabled. `public.admin_profiles` is absent from the target catalog results.
- Service constraint allows exactly `han-nhom`, `han-sat`, `mai-ton`, `tran-la-phong`, `gia-cong-cua-cong-hang-rao`. Status is constrained to `new`. These definitions match the baseline shape, not the three-status admin extension; they do not establish migration execution history.
- The visible target policy is `contact_writer_insert`, an INSERT policy for `contact_writer`, with field/slug/status checks. Relation-level ACL grants are recorded below. **Column ACLs were not queried:** relation-level `runtime_insert=false` does not establish lack of column-level INSERT rights. Effective column grants and function-mediated privileges remain unverified; do not infer that V1 contact writes are broken or that this role can serve V2.
- Eight non-system schemas and 45 non-system relation names were observed, with schema usage granted to this runtime role only for `public` among those schemas. No result reached the 2,001-row cap. Default privilege metadata contains grants to `anon`, `authenticated`, and `service_role`; future V2 objects require explicit ACL review rather than assuming private defaults.
- Migration tracking metadata names are `auth.schema_migrations`, `realtime.schema_migrations`, and `storage.migrations`; only their column definitions were collected. No app migration ledger was identified by the name-based scan. No tracking rows were read.
- **Timeout limitation:** the pooler/server reported `statement_timeout=2min` and `lock_timeout=0`, despite the client's requested five-second statement timeout and startup lock timeout. The client query timeout was seven seconds. The run finished in about five seconds; no claim is made that the requested server-side timeout settings took effect. A future separately authorized survey should use and verify transaction-local timeout settings.
- This is a completed catalog-query run with the above coverage limits, not a complete authorization or deployment certification. No further connection was opened to fill the gaps.

## Target consistency

```json
{
  "projectFingerprint": "bcfd609e681801d3",
  "configuredProjectReferencesAgree": true,
  "configuredDatabase": "postgres",
  "configuredRole": "contact_writer",
  "rawProjectReferenceAndConnectionStringOmitted": true
}
```

## Live identity

```json
[
  {
    "database_name": "postgres",
    "current_role": "contact_writer",
    "session_role": "contact_writer",
    "postgres_version": "PostgreSQL 17.11 on x86_64-pc-linux-gnu, compiled by gcc (GCC) 15.2.0, 64-bit",
    "transaction_read_only": "on",
    "statement_timeout": "2min",
    "lock_timeout": "0"
  }
]
```

## Transport

```json
{
  "certificateVerification": true,
  "ca": "Existing V1 server/certs/prod-ca-2021.crt",
  "identityMatchesConfiguredRoleAndDatabase": true
}
```

## Runtime role and memberships

```json
[
  {
    "rolname": "authenticated",
    "rolsuper": false,
    "rolinherit": true,
    "rolcreaterole": false,
    "rolcreatedb": false,
    "rolcanlogin": false,
    "rolreplication": false,
    "rolbypassrls": false
  },
  {
    "rolname": "anon",
    "rolsuper": false,
    "rolinherit": true,
    "rolcreaterole": false,
    "rolcreatedb": false,
    "rolcanlogin": false,
    "rolreplication": false,
    "rolbypassrls": false
  },
  {
    "rolname": "contact_writer",
    "rolsuper": false,
    "rolinherit": false,
    "rolcreaterole": false,
    "rolcreatedb": false,
    "rolcanlogin": true,
    "rolreplication": false,
    "rolbypassrls": false
  }
]
```

## Membership edges involving runtime role

```json
[
  {
    "granted_role": "contact_writer",
    "member": "postgres",
    "admin_option": true,
    "inherit_option": false,
    "set_option": false
  }
]
```

## Schema visibility and effective privileges

```json
[
  {
    "schema_name": "auth",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "extensions",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "graphql",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "graphql_public",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "public",
    "runtime_usage": true,
    "runtime_create": false
  },
  {
    "schema_name": "realtime",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "storage",
    "runtime_usage": false,
    "runtime_create": false
  },
  {
    "schema_name": "vault",
    "runtime_usage": false,
    "runtime_create": false
  }
]
```

## Non-system relation names and runtime privileges (metadata only)

```json
[
  {
    "schema_name": "auth",
    "relation_name": "audit_log_entries",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "custom_oauth_providers",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "flow_state",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "identities",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "instances",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "mfa_amr_claims",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "mfa_challenges",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "mfa_factors",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "mfa_recovery_code_sets",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "mfa_recovery_codes",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "oauth_authorizations",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "oauth_client_states",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "oauth_clients",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "oauth_consents",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "one_time_tokens",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "refresh_tokens",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "saml_providers",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "saml_relay_states",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "schema_migrations",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "scim_tokens",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "scim_users",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "sessions",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "sso_domains",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "sso_providers",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "users",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "webauthn_challenges",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "auth",
    "relation_name": "webauthn_credentials",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "extensions",
    "relation_name": "pg_stat_statements",
    "relkind": "v",
    "schema_usage": false,
    "runtime_select": true,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "extensions",
    "relation_name": "pg_stat_statements_info",
    "relkind": "v",
    "schema_usage": false,
    "runtime_select": true,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "public",
    "relation_name": "contact_requests",
    "relkind": "r",
    "schema_usage": true,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "realtime",
    "relation_name": "messages",
    "relkind": "p",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "realtime",
    "relation_name": "schema_migrations",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "realtime",
    "relation_name": "subscription",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "bucket_lifecycle_states",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "buckets",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "buckets_analytics",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "buckets_vectors",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "lifecycle_abandoned_artifacts",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "migrations",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "objects",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "s3_multipart_uploads",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "s3_multipart_uploads_parts",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "storage",
    "relation_name": "vector_indexes",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "vault",
    "relation_name": "decrypted_secrets",
    "relkind": "v",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  },
  {
    "schema_name": "vault",
    "relation_name": "secrets",
    "relkind": "r",
    "schema_usage": false,
    "runtime_select": false,
    "runtime_insert": false,
    "runtime_update": false,
    "runtime_delete": false
  }
]
```

## V1 target relations and RLS

```json
[
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "owner": "postgres",
    "relrowsecurity": true,
    "relforcerowsecurity": true
  }
]
```

## V1 target columns

```json
[
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 1,
    "column_name": "id",
    "data_type": "uuid",
    "not_null": true,
    "default_expression": "gen_random_uuid()"
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 2,
    "column_name": "name",
    "data_type": "text",
    "not_null": true,
    "default_expression": null
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 3,
    "column_name": "phone",
    "data_type": "text",
    "not_null": true,
    "default_expression": null
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 4,
    "column_name": "service_slug",
    "data_type": "text",
    "not_null": true,
    "default_expression": null
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 5,
    "column_name": "message",
    "data_type": "text",
    "not_null": false,
    "default_expression": null
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 6,
    "column_name": "status",
    "data_type": "text",
    "not_null": true,
    "default_expression": "'new'::text"
  },
  {
    "schema_name": "public",
    "relname": "contact_requests",
    "position": 7,
    "column_name": "created_at",
    "data_type": "timestamp with time zone",
    "not_null": true,
    "default_expression": "now()"
  }
]
```

## V1 constraints including service and status

```json
[
  {
    "relname": "contact_requests",
    "conname": "contact_requests_message_ck",
    "contype": "c",
    "definition": "CHECK (message IS NULL OR length(btrim(message)) <= 2000)"
  },
  {
    "relname": "contact_requests",
    "conname": "contact_requests_name_ck",
    "contype": "c",
    "definition": "CHECK (length(btrim(name)) >= 1 AND length(btrim(name)) <= 120)"
  },
  {
    "relname": "contact_requests",
    "conname": "contact_requests_phone_ck",
    "contype": "c",
    "definition": "CHECK (length(btrim(phone)) >= 1 AND length(btrim(phone)) <= 40)"
  },
  {
    "relname": "contact_requests",
    "conname": "contact_requests_pkey",
    "contype": "p",
    "definition": "PRIMARY KEY (id)"
  },
  {
    "relname": "contact_requests",
    "conname": "contact_requests_service_slug_ck",
    "contype": "c",
    "definition": "CHECK (service_slug = ANY (ARRAY['han-nhom'::text, 'han-sat'::text, 'mai-ton'::text, 'tran-la-phong'::text, 'gia-cong-cua-cong-hang-rao'::text]))"
  },
  {
    "relname": "contact_requests",
    "conname": "contact_requests_status_ck",
    "contype": "c",
    "definition": "CHECK (status = 'new'::text)"
  }
]
```

## V1 policy definitions

```json
[
  {
    "schemaname": "public",
    "tablename": "contact_requests",
    "policyname": "contact_writer_insert",
    "permissive": "PERMISSIVE",
    "roles": "{contact_writer}",
    "cmd": "INSERT",
    "qual": null,
    "with_check": "((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 120) AND (length(btrim(phone)) >= 1) AND (length(btrim(phone)) <= 40) AND (service_slug = ANY (ARRAY['han-nhom'::text, 'han-sat'::text, 'mai-ton'::text, 'tran-la-phong'::text, 'gia-cong-cua-cong-hang-rao'::text])) AND ((message IS NULL) OR (length(btrim(message)) <= 2000)) AND (status = 'new'::text))"
  }
]
```

## V1 relation ACL grants

```json
[
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "relname": "contact_requests",
    "grantee": "postgres",
    "grantor": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  }
]
```

## Default privilege definitions

```json
[
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "anon",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "authenticated",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "service_role",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "f",
    "grantee": "anon",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "f",
    "grantee": "authenticated",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "f",
    "grantee": "service_role",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "postgres",
    "schema_name": "storage",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "extensions",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "f",
    "grantee": "anon",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "f",
    "grantee": "authenticated",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "f",
    "grantee": "service_role",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "f",
    "grantee": "anon",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "f",
    "grantee": "authenticated",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "f",
    "grantee": "service_role",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "graphql_public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "anon",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "authenticated",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "S",
    "grantee": "service_role",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "anon",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "authenticated",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "f",
    "grantee": "service_role",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "anon",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "authenticated",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "public",
    "defaclobjtype": "r",
    "grantee": "service_role",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "f",
    "grantee": "dashboard_user",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": true
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_admin",
    "schema_name": "realtime",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "dashboard_user",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "S",
    "grantee": "postgres",
    "privilege_type": "USAGE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "f",
    "grantee": "dashboard_user",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "f",
    "grantee": "postgres",
    "privilege_type": "EXECUTE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "dashboard_user",
    "privilege_type": "UPDATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "DELETE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "INSERT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "MAINTAIN",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "REFERENCES",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "SELECT",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRIGGER",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "TRUNCATE",
    "is_grantable": false
  },
  {
    "owner": "supabase_auth_admin",
    "schema_name": "auth",
    "defaclobjtype": "r",
    "grantee": "postgres",
    "privilege_type": "UPDATE",
    "is_grantable": false
  }
]
```

## Migration tracking relation and column names only

```json
[
  {
    "schema_name": "auth",
    "relation_name": "schema_migrations",
    "position": 1,
    "column_name": "version",
    "data_type": "character varying(255)"
  },
  {
    "schema_name": "realtime",
    "relation_name": "schema_migrations",
    "position": 1,
    "column_name": "version",
    "data_type": "bigint"
  },
  {
    "schema_name": "realtime",
    "relation_name": "schema_migrations",
    "position": 2,
    "column_name": "inserted_at",
    "data_type": "timestamp(0) without time zone"
  },
  {
    "schema_name": "storage",
    "relation_name": "migrations",
    "position": 1,
    "column_name": "id",
    "data_type": "integer"
  },
  {
    "schema_name": "storage",
    "relation_name": "migrations",
    "position": 2,
    "column_name": "name",
    "data_type": "character varying(100)"
  },
  {
    "schema_name": "storage",
    "relation_name": "migrations",
    "position": 3,
    "column_name": "hash",
    "data_type": "character varying(40)"
  },
  {
    "schema_name": "storage",
    "relation_name": "migrations",
    "position": 4,
    "column_name": "executed_at",
    "data_type": "timestamp without time zone"
  }
]
```

## Boundaries and unknowns

No live data rows were inspected. Migration tracking names and column metadata do not prove which migrations executed. Catalog policies/grants are evidence of definitions, not end-to-end authorization tests. Supabase global Auth settings, signup configuration, Storage policies/objects, admin membership rows, dashboard ownership, hosting access, and cross-role execution behavior remain unverified. No permission elevation or second connection is attempted to resolve unknowns. This survey does not authorize V1 mutation or select the V2 database design.
