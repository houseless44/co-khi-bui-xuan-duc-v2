// Read-only pre-write gate. Never applies SQL, creates accounts or prints credentials.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { resolve } from 'node:path';
import pg from 'pg';
const digest = (value) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const report = {
  executedAt: new Date().toISOString(),
  outcome: 'incomplete',
  writesPerformed: false,
  checks: {},
  catalogs: {},
  metadata: {},
};
let client;
let phase = 'configuration';
try {
  const env = parseEnv(readFileSync('.env.b2-provisioning.local', 'utf8'));
  const app = parseEnv(readFileSync('.env.local', 'utf8'));
  const url = new URL(env.B2_PROVISION_DATABASE_URL);
  const ref = url.hostname.match(/^db\.([a-z0-9]{20})\.supabase\.co$/)?.[1];
  const fingerprint = createHash('sha256')
    .update(ref ?? '')
    .digest('hex')
    .slice(0, 16);
  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !ref ||
    fingerprint !== 'bcfd609e681801d3' ||
    url.search ||
    url.hash ||
    (url.port && url.port !== '5432') ||
    url.pathname !== '/postgres' ||
    decodeURIComponent(url.username) !== 'postgres' ||
    !url.password ||
    !app.V2_ADMIN_EMAIL ||
    !env.B2_MEDIA_READER_EMAIL ||
    app.V2_ADMIN_EMAIL.toLowerCase() === env.B2_MEDIA_READER_EMAIL.toLowerCase()
  )
    throw Error('Configuration gate failed');
  for (const email of [app.V2_ADMIN_EMAIL, env.B2_MEDIA_READER_EMAIL]) {
    if (email !== email.trim().toLowerCase() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw Error('Identity format gate failed');
  }
  phase = 'cli-target';
  const cli = spawnSync(
    process.execPath,
    [
      '.cache/supabase-cli/node_modules/supabase/dist/supabase.js',
      'projects',
      'list',
      '--output',
      'json',
      '--agent',
      'no',
    ],
    {
      env: { ...process.env, SUPABASE_HOME: resolve('.cache/supabase-home') },
      encoding: 'utf8',
      timeout: 20000,
      maxBuffer: 1048576,
    },
  );
  if (cli.status !== 0) throw Error('CLI target verification unavailable');
  const parsed = JSON.parse(cli.stdout);
  const projects = Array.isArray(parsed) ? parsed : parsed.projects;
  const matches = projects.filter((p) => p.name === 'dacs2-contact-test');
  if (matches.length !== 1 || ![matches[0].id, matches[0].ref].includes(ref))
    throw Error('CLI target mismatch');
  report.target = {
    projectName: 'dacs2-contact-test',
    fingerprint,
    cliNameReferenceMatch: true,
    database: 'postgres',
  };
  phase = 'connect';
  client = new pg.Client({
    host: url.hostname,
    port: 5432,
    user: 'postgres',
    password: decodeURIComponent(url.password),
    database: 'postgres',
    ssl: {
      rejectUnauthorized: true,
      ca: readFileSync('.cache/supabase-ca/prod-ca-2021.crt', 'utf8'),
    },
    connectionTimeoutMillis: 5000,
    query_timeout: 7000,
    options: '-c default_transaction_read_only=on',
    application_name: 'v2-b2-provisioning-preflight',
  });
  client.on('error', () => {});
  await client.connect();
  await client.query('BEGIN READ ONLY');
  await client.query(
    "SET LOCAL statement_timeout='5s'; SET LOCAL lock_timeout='2s'; SET LOCAL idle_in_transaction_session_timeout='5s'",
  );
  const identity = (
    await client.query(
      "SELECT current_user::text AS role,session_user::text AS session_role,current_database() AS database,current_setting('transaction_read_only') AS read_only,current_setting('statement_timeout') AS statement_timeout,current_setting('lock_timeout') AS lock_timeout,current_setting('idle_in_transaction_session_timeout') AS idle_timeout,current_setting('server_version') AS version",
    )
  ).rows[0];
  if (
    identity.role !== 'postgres' ||
    identity.session_role !== 'postgres' ||
    identity.database !== 'postgres' ||
    identity.read_only !== 'on' ||
    identity.statement_timeout !== '5s' ||
    identity.lock_timeout !== '2s' ||
    identity.idle_timeout !== '5s'
  )
    throw Error('Identity/timeouts mismatch');
  report.checks = {
    tlsVerified: true,
    identity,
    purpose: 'provisioning-only; never website runtime',
  };
  const queries = {
    schemas:
      "SELECT nspname,pg_get_userbyid(nspowner) AS owner,nspacl::text AS acl FROM pg_namespace WHERE nspname IN('v2','public','auth','storage') ORDER BY 1",
    roles:
      "SELECT rolname,rolsuper,rolcreaterole,rolcreatedb,rolcanlogin,rolbypassrls,rolreplication FROM pg_roles WHERE rolname IN('postgres','v2_schema_owner','v2_operation_owner','v2_public_runtime','v2_admin_runtime','v2_session_runtime') ORDER BY 1",
    memberships:
      "SELECT p.rolname AS parent,m.rolname AS member,a.admin_option,a.inherit_option,a.set_option FROM pg_auth_members a JOIN pg_roles p ON p.oid=a.roleid JOIN pg_roles m ON m.oid=a.member WHERE m.rolname='postgres' OR p.rolname LIKE 'v2_%' OR m.rolname LIKE 'v2_%' ORDER BY 1,2 LIMIT 2001",
    relations:
      "SELECT n.nspname,c.relname,c.relkind,pg_get_userbyid(c.relowner) AS owner,c.relrowsecurity,c.relforcerowsecurity,c.relacl::text AS acl,pg_has_role(current_user,c.relowner,'USAGE') AS can_act_as_owner FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname='public' AND c.relname='contact_requests') OR n.nspname='v2' OR (n.nspname='storage' AND c.relname IN('objects','buckets')) ORDER BY 1,2 LIMIT 2001",
    columns:
      "SELECT n.nspname,c.relname,a.attname,format_type(a.atttypid,a.atttypmod) AS type,a.attnotnull,a.attacl::text AS acl,pg_get_expr(d.adbin,d.adrelid) AS default_expression FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace LEFT JOIN pg_attrdef d ON d.adrelid=c.oid AND d.adnum=a.attnum WHERE a.attnum>0 AND NOT a.attisdropped AND ((n.nspname='public' AND c.relname='contact_requests') OR n.nspname='v2' OR (n.nspname='storage' AND c.relname IN('objects','buckets'))) ORDER BY 1,2,a.attnum LIMIT 2001",
    constraints:
      "SELECT n.nspname,c.relname,k.conname,pg_get_constraintdef(k.oid,true) AS definition FROM pg_constraint k JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace WHERE (n.nspname='public' AND c.relname='contact_requests') OR n.nspname='v2' ORDER BY 1,2,3 LIMIT 2001",
    indexes:
      "SELECT schemaname,tablename,indexname,indexdef FROM pg_indexes WHERE (schemaname='public' AND tablename='contact_requests') OR schemaname='v2' ORDER BY 1,2,3 LIMIT 2001",
    policies:
      "SELECT schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check FROM pg_policies WHERE schemaname IN('public','v2','storage','auth') ORDER BY 1,2,3 LIMIT 2001",
    defaults:
      'SELECT pg_get_userbyid(d.defaclrole) AS creator,n.nspname,d.defaclobjtype,d.defaclacl::text AS acl FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace ORDER BY 1,2,3 LIMIT 2001',
    functions:
      "SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args,pg_get_userbyid(p.proowner) AS owner,p.prosecdef,p.proconfig,p.proacl::text AS acl FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname IN('public','v2') ORDER BY 1,2,3 LIMIT 2001",
    providerHelpers:
      "SELECT n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) AS args,pg_get_userbyid(p.proowner) AS owner,p.prosecdef,p.proacl::text AS acl,pg_get_functiondef(p.oid) AS definition,has_function_privilege(current_user,p.oid,'EXECUTE') AS executable FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE (n.nspname='auth' AND p.proname='uid') OR (n.nspname='storage' AND p.proname IN('allow_any_operation','allow_only_operation','get_operation')) ORDER BY 1,2,3 LIMIT 2001",
    eventTriggers:
      'SELECT e.evtname,e.evtevent,pg_get_userbyid(e.evtowner) AS owner,e.evtenabled,e.evttags,n.nspname AS function_schema,p.proname AS function_name,pg_get_functiondef(p.oid) AS definition FROM pg_event_trigger e JOIN pg_proc p ON p.oid=e.evtfoid JOIN pg_namespace n ON n.oid=p.pronamespace ORDER BY 1 LIMIT 2001',
    defaultAclGrants:
      "SELECT pg_get_userbyid(d.defaclrole) AS creator,n.nspname AS schema,d.defaclobjtype AS type,CASE WHEN a.grantee=0 THEN 'PUBLIC' ELSE pg_get_userbyid(a.grantee) END AS grantee,a.privilege_type,a.is_grantable FROM pg_default_acl d LEFT JOIN pg_namespace n ON n.oid=d.defaclnamespace CROSS JOIN LATERAL aclexplode(d.defaclacl) a ORDER BY 1,2,3,4,5 LIMIT 2001",
    databaseCreate:
      "SELECT has_database_privilege(current_user,current_database(),'CREATE') AS allowed",
    providerCapabilities:
      "SELECT current_setting('supautils.policy_grants',true) AS policy_grants,has_schema_privilege(current_user,'auth','USAGE WITH GRANT OPTION') AS auth_usage_grantable,has_function_privilege(current_user,'auth.uid()','EXECUTE WITH GRANT OPTION') AS auth_uid_grantable,current_setting('shared_preload_libraries') AS preload,current_setting('session_preload_libraries') AS session_preload,(SELECT extversion FROM pg_extension WHERE extname='supautils') AS version",
  };
  for (const [name, sql] of Object.entries(queries)) {
    phase = name;
    const rows = (await client.query(sql)).rows;
    if (rows.length >= 2001) throw Error('Catalog truncated');
    report.catalogs[name] = { rows: rows.length, sha256: digest(rows) };
    if (name === 'schemas')
      report.metadata.schemas = rows.map(({ nspname, owner }) => ({ schema: nspname, owner }));
    if (name === 'roles' || name === 'memberships' || name === 'databaseCreate')
      report.metadata[name] = rows;
    if (name === 'relations')
      report.metadata.relations = rows.map(({ acl, ...row }) => ({
        ...row,
        aclSha256: digest(acl),
      }));
    if (name === 'policies')
      report.metadata.policies = rows.map(({ qual, with_check, ...row }) => ({
        ...row,
        predicateSha256: digest([qual, with_check]),
        unconditionalRead: qual === 'true',
        unconditionalWrite: with_check === 'true',
      }));
    if (name === 'providerHelpers')
      report.metadata.providerHelpers = rows.map(({ definition, acl, ...row }) => ({
        ...row,
        definitionSha256: digest(definition),
        aclSha256: digest(acl),
      }));
    if (name === 'eventTriggers')
      report.metadata.eventTriggers = rows.map(({ definition, ...row }) => ({
        ...row,
        definitionSha256: digest(definition),
      }));
    if (name === 'defaultAclGrants') report.metadata.defaultAclGrants = rows;
    if (name === 'defaults')
      report.metadata.defaultCreators = rows.map(({ creator, nspname, defaclobjtype, acl }) => ({
        creator,
        schema: nspname,
        type: defaclobjtype,
        aclSha256: digest(acl),
      }));
    if (name === 'providerCapabilities') {
      const row = rows[0];
      const grants = JSON.parse(row.policy_grants || '{}');
      report.metadata.providerCapabilities = {
        storagePolicyGrant: grants.postgres?.includes('storage.objects') === true,
        supautilsPreloaded:
          row.preload
            ?.split(',')
            .map((s) => s.trim())
            .includes('supautils') === true,
        supautilsSessionPreloaded:
          row.session_preload
            ?.split(',')
            .map((s) => s.trim())
            .includes('supautils') === true,
        supautilsVersion: row.version,
        authUsageGrantable: row.auth_usage_grantable,
        authUidGrantable: row.auth_uid_grantable,
        policyGrantsSha256: digest(grants),
      };
    }
  }
  phase = 'designated-identity-bindings';
  const admin = (
    await client.query(
      "SELECT id,encode(sha256(convert_to(email,'UTF8')),'hex') AS email_sha256,email_confirmed_at IS NOT NULL AS confirmed,deleted_at IS NOT NULL AS deleted,banned_until>clock_timestamp() AS banned FROM auth.users WHERE lower(email)=lower($1) LIMIT 3",
      [app.V2_ADMIN_EMAIL],
    )
  ).rows;
  const reader = (
    await client.query('SELECT id FROM auth.users WHERE lower(email)=lower($1) LIMIT 3', [
      env.B2_MEDIA_READER_EMAIL,
    ])
  ).rows;
  report.metadata.identityBindings = {
    adminMatches: admin.length,
    admin: admin.map((r) => ({
      subjectSha256: digest(r.id),
      confirmed: r.confirmed,
      deleted: r.deleted,
      banned: r.banned === true,
      emailSha256: r.email_sha256,
    })),
    readerCollision: reader.length > 0,
    adminEmailSha256: createHash('sha256').update(app.V2_ADMIN_EMAIL).digest('hex'),
    readerEmailSha256: createHash('sha256').update(env.B2_MEDIA_READER_EMAIL).digest('hex'),
  };
  phase = 'bucket-collision';
  const bucket = (
    await client.query(
      "SELECT id,public,file_size_limit,allowed_mime_types FROM storage.buckets WHERE id='v2-media' OR name='v2-media' LIMIT 3",
    )
  ).rows;
  report.metadata.bucketCollision = { matches: bucket.length, sha256: digest(bucket) };
  await client.query('ROLLBACK');
  report.outcome = 'completed';
} catch (error) {
  report.failure = {
    phase,
    code: /^[A-Z0-9_]{2,60}$/.test(error.code ?? '') ? error.code : 'REVIEW_REQUIRED',
    detailsOmitted: true,
  };
  process.exitCode = 1;
} finally {
  if (client) {
    await client.query('ROLLBACK').catch(() => {});
    await client.end().catch(() => {});
  }
  const path = `docs/infrastructure/b2-provisioning-preflight-${report.executedAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(
    JSON.stringify({
      outcome: report.outcome,
      lastPhase: phase,
      report: path,
      writesPerformed: false,
    }),
  );
}
