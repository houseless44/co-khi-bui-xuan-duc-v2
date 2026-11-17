// B1 only: one configured TLS connection, catalog metadata, no role elevation/data rows.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { summarizeCatalog } from './b1-catalog-summary.mjs';

const v1 = new URL('../../co-khi-bui-xuan-duc-v1/', import.meta.url);
const requireV1 = createRequire(new URL('package.json', v1));
const { Pool } = requireV1('pg');
const dotenv = requireV1('dotenv');
const { createContactPoolConfig } = await import(new URL('server/postgresPoolConfig.js', v1));
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const report = {
  executedAt: new Date().toISOString(),
  authority: 'B1',
  outcome: 'incomplete',
  target: {},
  checks: {},
  catalogs: {},
  metadata: {},
  unknowns: [
    'No customer/Auth-user/Storage-object/migration-ledger rows read.',
    'Catalog visibility is not live end-to-end authorization or provider ownership.',
    'No DDL, business function, role elevation or provider Auth/Storage request.',
  ],
};
let pool;
let client;
let phase = 'configuration';
try {
  const env = dotenv.parse(readFileSync(new URL('.env', v1)));
  const url = new URL(env.DATABASE_URL);
  const role = decodeURIComponent(url.username).split('.')[0];
  const refs = new Set();
  const hostRef = url.hostname.match(/^db\.([a-z0-9]{20})\.supabase\.co$/)?.[1];
  const userRef = decodeURIComponent(url.username).match(/\.([a-z0-9]{20})$/)?.[1];
  if (hostRef) refs.add(hostRef);
  if (userRef) refs.add(userRef);
  for (const name of ['SUPABASE_URL', 'VITE_SUPABASE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) {
    if (!env[name]) continue;
    const ref = new URL(env[name]).hostname.match(/^([a-z0-9]{20})\.supabase\.co$/)?.[1];
    if (ref) refs.add(ref);
  }
  if (refs.size !== 1) throw new Error('Configured target inconsistent');
  report.target = {
    fingerprint: createHash('sha256')
      .update([...refs][0])
      .digest('hex')
      .slice(0, 16),
    referencesAgree: true,
  };
  if (
    report.target.fingerprint !== 'bcfd609e681801d3' ||
    role !== 'contact_writer' ||
    decodeURIComponent(url.pathname.slice(1)) !== 'postgres' ||
    !/^(?:db\.[a-z0-9]{20}\.supabase\.co|aws-[0-9]+-[a-z0-9-]+\.pooler\.supabase\.com)$/.test(
      url.hostname,
    )
  )
    throw new Error('Configured target differs from approved inventory baseline');
  pool = new Pool({
    ...createContactPoolConfig(
      env.DATABASE_URL,
      readFileSync(new URL('server/certs/prod-ca-2021.crt', v1)),
    ),
    max: 1,
    application_name: 'v2-b1-metadata-preflight',
    options: '-c default_transaction_read_only=on',
  });
  pool.on('error', () => {});
  phase = 'connect';
  client = await pool.connect();
  client.on('error', () => {});
  await client.query('BEGIN READ ONLY');
  await client.query("SET LOCAL statement_timeout='5s'");
  await client.query("SET LOCAL lock_timeout='2s'");
  await client.query("SET LOCAL idle_in_transaction_session_timeout='5s'");
  phase = 'identity-and-timeouts';
  const identity = (
    await client.query(`SELECT current_user::text AS role,session_user::text AS session_role,current_database() AS db,
    current_setting('server_version') AS version,current_setting('transaction_read_only') AS read_only,
    current_setting('statement_timeout') AS statement_timeout,current_setting('lock_timeout') AS lock_timeout,
    current_setting('idle_in_transaction_session_timeout') AS idle_timeout`)
  ).rows[0];
  if (
    identity.role !== role ||
    identity.session_role !== role ||
    identity.db !== decodeURIComponent(url.pathname.slice(1)) ||
    identity.read_only !== 'on' ||
    identity.statement_timeout !== '5s' ||
    identity.lock_timeout !== '2s' ||
    identity.idle_timeout !== '5s'
  )
    throw new Error('Verified settings mismatch');
  report.checks = {
    tlsCertificateVerification: true,
    configuredRoleAndDatabaseMatch: true,
    readOnly: true,
    statementTimeout: '5s',
    lockTimeout: '2s',
    idleTimeout: '5s',
    serverVersion: identity.version,
  };
  const queries = {
    schemas: `SELECT nspname,pg_get_userbyid(nspowner) AS owner,nspacl::text AS acl FROM pg_namespace WHERE nspname IN('v2','public','auth','storage','supabase_migrations') ORDER BY nspname`,
    roles: `SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolcanlogin,rolbypassrls,rolreplication FROM pg_roles WHERE rolname=current_user OR rolname IN('postgres','anon','authenticated','service_role','v2_schema_owner','v2_operation_owner','v2_public_runtime','v2_admin_runtime','v2_session_runtime') ORDER BY rolname`,
    memberships: `SELECT p.rolname AS parent,m.rolname AS member,a.admin_option,to_jsonb(a)->'inherit_option' AS inherit_option,to_jsonb(a)->'set_option' AS set_option FROM pg_auth_members a JOIN pg_roles p ON p.oid=a.roleid JOIN pg_roles m ON m.oid=a.member WHERE p.rolname=current_user OR m.rolname=current_user OR p.rolname LIKE 'v2_%' OR m.rolname LIKE 'v2_%' ORDER BY 1,2 LIMIT 2001`,
    relations: `SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,c.relforcerowsecurity,c.relacl::text AS acl FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname IN('public','v2','auth','storage','supabase_migrations') AND c.relkind IN('r','p','v','m','S') ORDER BY 1,2 LIMIT 2001`,
    columns: `SELECT n.nspname,c.relname,a.attnum,a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attacl::text AS acl,pg_get_expr(d.adbin,d.adrelid) AS default_expression FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE a.attnum>0 AND NOT a.attisdropped AND ((n.nspname='public' AND c.relname IN('contact_requests','admin_profiles')) OR n.nspname='v2') ORDER BY 1,2,3 LIMIT 2001`,
    constraints: `SELECT n.nspname,c.relname,k.conname,pg_get_constraintdef(k.oid,true) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname='public' AND c.relname IN('contact_requests','admin_profiles')) OR n.nspname='v2' ORDER BY 1,2,3 LIMIT 2001`,
    policies: `SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname IN('v2','public','storage','auth') ORDER BY 1,2,3 LIMIT 2001`,
    indexes: `SELECT schemaname,tablename,indexname,indexdef FROM pg_indexes WHERE (schemaname='public' AND tablename IN('contact_requests','admin_profiles')) OR schemaname='v2' ORDER BY 1,2,3 LIMIT 2001`,
    defaults: `SELECT pg_get_userbyid(d.defaclrole) AS creator,n.nspname,d.defaclobjtype,d.defaclacl::text AS acl FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3 LIMIT 2001`,
    functions: `SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args,pg_get_userbyid(p.proowner) AS owner,p.prosecdef,p.proconfig,p.proacl::text AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('v2','public') ORDER BY 1,2,3 LIMIT 2001`,
    eventTriggers: `SELECT evtname,evtevent,pg_get_userbyid(evtowner) AS owner,evtenabled FROM pg_event_trigger ORDER BY 1 LIMIT 2001`,
    effectivePrivileges: `SELECT 'database' AS resource,
      has_database_privilege(current_user,current_database(),'CREATE') AS can_create,
      NULL::boolean AS can_use,NULL::boolean AS can_select,NULL::boolean AS can_insert,NULL::boolean AS can_update,NULL::boolean AS can_delete,NULL::boolean AS any_column_insert
      UNION ALL SELECT 'schema:'||nspname,has_schema_privilege(current_user,oid,'CREATE'),has_schema_privilege(current_user,oid,'USAGE'),NULL,NULL,NULL,NULL,NULL
      FROM pg_namespace WHERE nspname IN('public','auth','storage','v2','supabase_migrations')
      UNION ALL SELECT 'table:public.contact_requests',NULL,NULL,has_table_privilege(current_user,c.oid,'SELECT'),
      has_table_privilege(current_user,c.oid,'INSERT'),has_table_privilege(current_user,c.oid,'UPDATE'),has_table_privilege(current_user,c.oid,'DELETE'),has_any_column_privilege(current_user,c.oid,'INSERT')
      FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='contact_requests'
      ORDER BY 1`,
    providerHelpers: `SELECT n.nspname AS schema,p.proname AS name,pg_get_function_identity_arguments(p.oid) AS args,
      pg_get_userbyid(p.proowner) AS owner,p.prosecdef AS security_definer,has_function_privilege(current_user,p.oid,'EXECUTE') AS executable
      FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
      WHERE (n.nspname='auth' AND p.proname='uid') OR (n.nspname='storage' AND p.proname IN('allow_any_operation','allow_only_operation','get_operation')) ORDER BY 1,2,3 LIMIT 2001`,
  };
  for (const [name, sql] of Object.entries(queries)) {
    phase = name;
    const rows = (await client.query(sql)).rows;
    if (rows.length >= 2001) throw new Error('Catalog truncated');
    // Store counts/hashes, not policy/default text that may embed private identifiers.
    report.catalogs[name] = { rows: rows.length, sha256: digest(rows) };
    const summary = summarizeCatalog(name, rows);
    if (summary !== undefined) report.metadata[name] = summary;
    if (name === 'schemas') report.checks.v2SchemaExists = rows.some((r) => r.nspname === 'v2');
    if (name === 'schemas')
      report.checks.v2NamespaceCollision = rows.some((r) => r.nspname === 'v2');
    if (name === 'roles')
      report.checks.provisioningRoleVisible = rows.some((r) => r.rolname === 'postgres');
    if (name === 'roles')
      report.checks.configuredRoleHasBroadFlags = rows.some(
        (r) =>
          r.rolname === role &&
          (r.rolsuper || r.rolcreaterole || r.rolcreatedb || r.rolbypassrls || r.rolreplication),
      );
    if (name === 'roles' && report.checks.configuredRoleHasBroadFlags)
      throw new Error('Configured role has excessive authority');
  }
  phase = 'rollback';
  await client.query('ROLLBACK');
  report.outcome = 'completed';
  report.checks.migrationGateBlocked = true; // B1 success never grants B2 or proves its gates.
} catch (error) {
  report.failure = {
    phase,
    code: /^[A-Z0-9_]{2,48}$/.test(error?.code ?? '') ? error.code : 'REVIEW_REQUIRED',
    rawDetailsOmitted: true,
  };
  process.exitCode = 1;
} finally {
  if (client) {
    try {
      await client.query('ROLLBACK');
    } catch {}
    client.release(true);
  }
  if (pool) {
    try {
      await pool.end();
    } catch {}
  }
  const name = `b2-readonly-${report.executedAt.replace(/[:.]/g, '-')}.json`;
  const target = new URL(`../docs/infrastructure/${name}`, import.meta.url);
  writeFileSync(target, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(
    JSON.stringify({
      outcome: report.outcome,
      lastPhase: phase,
      report: `docs/infrastructure/${name}`,
    }),
  );
}
