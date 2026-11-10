// R01 only: one verified-TLS connection; catalog metadata in an explicit read-only transaction.
// Uses existing V1 dependencies/configuration without copying credentials or invoking its verifier.
// Recorded run caveats: the pooler did not apply requested startup timeout overrides;
// column ACLs were not surveyed. See the curated report for observed values and limits.
// Running this script replaces the generated report and requires fresh live-operation authority.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const v1 = new URL('../../co-khi-bui-xuan-duc-v1/', import.meta.url);
const requireV1 = createRequire(new URL('package.json', v1));
const { Pool } = requireV1('pg');
const dotenv = requireV1('dotenv');
const reportUrl = new URL('../docs/infrastructure/supabase-inventory.md', import.meta.url);
const sections = [];
let pool;
let client;
let transaction = false;
let phase = 'local-configuration';
let outcome = 'incomplete';
function record(title, value) {
  sections.push(`## ${title}\n\n\`\`\`json\n${JSON.stringify(value, null, 2)}\n\`\`\``);
}
function safeCode(error) {
  return /^[A-Z0-9_]{2,48}$/.test(error?.code ?? '') ? error.code : 'UNCLASSIFIED';
}
function fail(code) {
  const error = new Error();
  error.code = code;
  throw error;
}

try {
  const env = dotenv.parse(readFileSync(new URL('.env', v1)));
  if (!env.DATABASE_URL) fail('CONFIG_MISSING');
  const configured = new URL(env.DATABASE_URL);
  const configuredRole = decodeURIComponent(configured.username).split('.')[0];
  const references = new Set();
  const userRef = decodeURIComponent(configured.username).match(/\.([a-z0-9]{20})$/)?.[1];
  const hostRef = configured.hostname.match(/^db\.([a-z0-9]{20})\.supabase\.co$/)?.[1];
  if (userRef) references.add(userRef);
  if (hostRef) references.add(hostRef);
  for (const key of ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) {
    if (!env[key]) continue;
    const ref = new URL(env[key]).hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
    if (ref) references.add(ref);
  }
  if (references.size !== 1) fail('PROJECT_REFERENCE_NOT_UNAMBIGUOUS');
  record('Target consistency', {
    projectFingerprint: createHash('sha256')
      .update([...references][0])
      .digest('hex')
      .slice(0, 16),
    configuredProjectReferencesAgree: true,
    configuredDatabase: decodeURIComponent(configured.pathname.slice(1)),
    configuredRole,
    rawProjectReferenceAndConnectionStringOmitted: true,
  });
  const { createContactPoolConfig } = await import(new URL('server/postgresPoolConfig.js', v1));
  const config = createContactPoolConfig(
    env.DATABASE_URL,
    readFileSync(new URL('server/certs/prod-ca-2021.crt', v1)),
  );
  pool = new Pool({
    ...config,
    max: 1,
    options:
      '-c default_transaction_read_only=on -c idle_in_transaction_session_timeout=15000 -c lock_timeout=2000',
    application_name: 'v2-r01-readonly-metadata',
  });
  // Suppress raw pg error details, including asynchronous connection errors.
  pool.on('error', () => {});
  phase = 'verified-TLS-connection';
  client = await pool.connect();
  client.on('error', () => {});
  phase = 'begin-read-only';
  await client.query('BEGIN READ ONLY');
  transaction = true;
  async function query(title, sql) {
    phase = title;
    const result = await client.query(sql);
    record(title, result.rows);
    return result.rows;
  }
  const identity = await query(
    'Live identity',
    `SELECT current_database() AS database_name, current_user::text AS current_role, session_user::text AS session_role, version() AS postgres_version, current_setting('transaction_read_only') AS transaction_read_only, current_setting('statement_timeout') AS statement_timeout, current_setting('lock_timeout') AS lock_timeout`,
  );
  if (
    identity[0].database_name !== decodeURIComponent(configured.pathname.slice(1)) ||
    identity[0].current_role !== configuredRole ||
    identity[0].session_role !== configuredRole ||
    identity[0].transaction_read_only !== 'on'
  )
    fail('LIVE_IDENTITY_MISMATCH');
  record('Transport', {
    certificateVerification: true,
    ca: 'Existing V1 server/certs/prod-ca-2021.crt',
    identityMatchesConfiguredRoleAndDatabase: true,
  });
  await query(
    'Runtime role and memberships',
    `SELECT r.rolname, r.rolsuper, r.rolinherit, r.rolcreaterole, r.rolcreatedb, r.rolcanlogin, r.rolreplication, r.rolbypassrls FROM pg_catalog.pg_roles r WHERE r.rolname IN (current_user, 'contact_writer', 'anon', 'authenticated');`,
  );
  await query(
    'Membership edges involving runtime role',
    `SELECT p.rolname AS granted_role, m.rolname AS member, a.admin_option, to_jsonb(a)->'inherit_option' AS inherit_option, to_jsonb(a)->'set_option' AS set_option FROM pg_catalog.pg_auth_members a JOIN pg_catalog.pg_roles p ON p.oid=a.roleid JOIN pg_catalog.pg_roles m ON m.oid=a.member WHERE p.rolname=current_user OR m.rolname=current_user ORDER BY 1,2`,
  );
  await query(
    'Schema visibility and effective privileges',
    `SELECT n.nspname AS schema_name, pg_catalog.has_schema_privilege(n.oid,'USAGE') AS runtime_usage, pg_catalog.has_schema_privilege(n.oid,'CREATE') AS runtime_create FROM pg_catalog.pg_namespace n WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname <> 'information_schema' ORDER BY 1 LIMIT 2001`,
  );
  await query(
    'Non-system relation names and runtime privileges (metadata only)',
    `SELECT n.nspname AS schema_name,c.relname AS relation_name,c.relkind,pg_catalog.has_schema_privilege(n.oid,'USAGE') AS schema_usage,pg_catalog.has_table_privilege(c.oid,'SELECT') AS runtime_select,pg_catalog.has_table_privilege(c.oid,'INSERT') AS runtime_insert,pg_catalog.has_table_privilege(c.oid,'UPDATE') AS runtime_update,pg_catalog.has_table_privilege(c.oid,'DELETE') AS runtime_delete FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname NOT LIKE 'pg_%' AND n.nspname <> 'information_schema' AND c.relkind IN ('r','p','v','m','f') ORDER BY 1,2 LIMIT 2001`,
  );
  await query(
    'V1 target relations and RLS',
    `SELECT n.nspname AS schema_name,c.relname,pg_catalog.pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,c.relforcerowsecurity FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('contact_requests','admin_profiles') ORDER BY c.relname`,
  );
  await query(
    'V1 target columns',
    `SELECT n.nspname AS schema_name,c.relname,a.attnum AS position,a.attname AS column_name,pg_catalog.format_type(a.atttypid,a.atttypmod) AS data_type,a.attnotnull AS not_null,pg_catalog.pg_get_expr(d.adbin,d.adrelid) AS default_expression FROM pg_catalog.pg_attribute a JOIN pg_catalog.pg_class c ON c.oid=a.attrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_catalog.pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE n.nspname='public' AND c.relname IN ('contact_requests','admin_profiles') AND a.attnum>0 AND NOT a.attisdropped ORDER BY c.relname,a.attnum`,
  );
  await query(
    'V1 constraints including service and status',
    `SELECT c.relname,k.conname,k.contype,pg_catalog.pg_get_constraintdef(k.oid,true) AS definition FROM pg_catalog.pg_constraint k JOIN pg_catalog.pg_class c ON c.oid=k.conrelid JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname IN ('contact_requests','admin_profiles') ORDER BY c.relname,k.conname`,
  );
  await query(
    'V1 policy definitions',
    `SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_catalog.pg_policies WHERE schemaname='public' AND tablename IN ('contact_requests','admin_profiles') ORDER BY tablename,policyname`,
  );
  await query(
    'V1 relation ACL grants',
    `SELECT c.relname,CASE WHEN acl.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee) END AS grantee,pg_catalog.pg_get_userbyid(acl.grantor) AS grantor,acl.privilege_type,acl.is_grantable FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace CROSS JOIN LATERAL pg_catalog.aclexplode(COALESCE(c.relacl,pg_catalog.acldefault('r',c.relowner))) acl WHERE n.nspname='public' AND c.relname IN ('contact_requests','admin_profiles') ORDER BY c.relname,grantee,acl.privilege_type`,
  );
  await query(
    'Default privilege definitions',
    `SELECT pg_catalog.pg_get_userbyid(d.defaclrole) AS owner,n.nspname AS schema_name,d.defaclobjtype,CASE WHEN acl.grantee=0 THEN 'PUBLIC' ELSE pg_catalog.pg_get_userbyid(acl.grantee) END AS grantee,acl.privilege_type,acl.is_grantable FROM pg_catalog.pg_default_acl d LEFT JOIN pg_catalog.pg_namespace n ON n.oid=d.defaclnamespace CROSS JOIN LATERAL pg_catalog.aclexplode(d.defaclacl) acl ORDER BY 1,2,3,4,5 LIMIT 2001`,
  );
  await query(
    'Migration tracking relation and column names only',
    `SELECT n.nspname AS schema_name,c.relname AS relation_name,a.attnum AS position,a.attname AS column_name,pg_catalog.format_type(a.atttypid,a.atttypmod) AS data_type FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace JOIN pg_catalog.pg_attribute a ON a.attrelid=c.oid AND a.attnum>0 AND NOT a.attisdropped WHERE n.nspname NOT LIKE 'pg_%' AND (n.nspname ILIKE '%migration%' OR c.relname ILIKE '%migration%') AND c.relkind IN ('r','p','v') ORDER BY 1,2,3 LIMIT 2001`,
  );
  phase = 'rollback';
  await client.query('ROLLBACK');
  transaction = false;
  outcome = 'completed';
} catch (error) {
  record('Sanitized failure', {
    phase,
    code: safeCode(error),
    category: phase === 'local-configuration' ? 'configuration' : 'connection-or-metadata-query',
    rawMessageOmitted: true,
  });
} finally {
  if (client) {
    if (transaction) {
      try {
        await client.query('ROLLBACK');
      } catch {}
    }
    client.release(true);
  }
  if (pool) {
    try {
      await pool.end();
    } catch {}
  }
  const preamble = `# Supabase R01 read-only metadata inventory\n\nExecuted: ${new Date().toISOString()}. Outcome: **${outcome}**.\n\nAuthority: Owner A+B1; exactly one configured connection attempt, no role elevation, verified existing CA, explicit BEGIN READ ONLY with timeouts. Queries address pg_catalog metadata only; no customer/contact, auth-user, storage-file, or migration-history rows were read. No DDL, migrations, Auth HTTP, business functions, or V1 filesystem writes. Session settings and transaction rollback only.\n\nProject fingerprint is a SHA-256 prefix of the internally compared configured project reference, not the reference itself. SQL confirms database/role identity; project identity is inferred from the configured TLS-verified endpoint and internal reference consistency, not an independent dashboard attestation. Catalog visibility does not imply application-data access. Lists are capped at 2,001 metadata rows per query; a list reaching that cap is incomplete.\n\n`;
  const unknowns =
    '\n\n## Boundaries and unknowns\n\nNo live data rows were inspected. Migration tracking names and column metadata do not prove which migrations executed. Catalog policies/grants are evidence of definitions, not end-to-end authorization tests. Supabase global Auth settings, signup configuration, Storage policies/objects, admin membership rows, dashboard ownership, hosting access, and cross-role execution behavior remain unverified. No permission elevation or second connection is attempted to resolve unknowns. This survey does not authorize V1 mutation or select the V2 database design.\n';
  mkdirSync(fileURLToPath(new URL('../docs/infrastructure/', import.meta.url)), {
    recursive: true,
  });
  writeFileSync(reportUrl, preamble + sections.join('\n\n') + unknowns);
  console.log(
    JSON.stringify({
      outcome,
      report: 'docs/infrastructure/supabase-inventory.md',
      lastPhase: phase,
    }),
  );
}
