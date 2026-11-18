// Owner explicitly authorized selected-project service_role in memory for GET only.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { parseEnv } from 'node:util';
import { resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import pg from 'pg';
let db;
const report = {
  executedAt: new Date().toISOString(),
  writesPerformed: false,
  outcome: 'incomplete',
};
try {
  const env = parseEnv(readFileSync('.env.b2-provisioning.local', 'utf8'));
  const app = parseEnv(readFileSync('.env.local', 'utf8'));
  const url = new URL(env.B2_PROVISION_DATABASE_URL);
  const ref = url.hostname.match(/^db\.([a-z0-9]{20})\.supabase\.co$/)?.[1];
  if (
    !ref ||
    createHash('sha256').update(ref).digest('hex').slice(0, 16) !== 'bcfd609e681801d3' ||
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    url.search ||
    url.hash ||
    url.pathname !== '/postgres' ||
    (url.port && url.port !== '5432') ||
    decodeURIComponent(url.username) !== 'postgres'
  )
    throw Error('TARGET_MISMATCH');
  const cli = spawnSync(
    process.execPath,
    [
      '.cache/supabase-cli/node_modules/supabase/dist/supabase.js',
      'projects',
      'api-keys',
      `--remote=${ref}`,
      '--reveal',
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
  if (cli.status !== 0) throw Error('KEY_READ_UNAVAILABLE');
  const parsed = JSON.parse(cli.stdout);
  const keys = Array.isArray(parsed) ? parsed : (parsed.keys ?? parsed.api_keys);
  const service = keys.find((k) => k.name === 'service_role');
  const anon = keys.find((k) => k.name === 'anon');
  if (!service?.api_key || !anon?.api_key) throw Error('LEGACY_KEYS_UNAVAILABLE');
  const claims = JSON.parse(
    Buffer.from(service.api_key.split('.')[1], 'base64url').toString('utf8'),
  );
  if (claims.role !== 'service_role' || claims.ref !== ref) throw Error('KEY_TARGET_MISMATCH');
  db = new pg.Client({
    host: url.hostname,
    port: 5432,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: 'postgres',
    ssl: {
      rejectUnauthorized: true,
      ca: readFileSync('.cache/supabase-ca/prod-ca-2021.crt', 'utf8'),
    },
    connectionTimeoutMillis: 5000,
    query_timeout: 7000,
    options: '-c default_transaction_read_only=on',
  });
  await db.connect();
  await db.query('BEGIN READ ONLY');
  await db.query(
    "SET LOCAL statement_timeout='5s'; SET LOCAL idle_in_transaction_session_timeout='5s'",
  );
  const rows = (
    await db.query('SELECT id FROM auth.users WHERE lower(email)=lower($1) LIMIT 2', [
      app.V2_ADMIN_EMAIL,
    ])
  ).rows;
  await db.query('ROLLBACK');
  if (rows.length !== 1) throw Error('ADMIN_BINDING_MISMATCH');
  const headers = { apikey: service.api_key, Authorization: `Bearer ${service.api_key}` };
  const a = await fetch(`https://${ref}.supabase.co/auth/v1/admin/users/${rows[0].id}`, {
    headers,
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  const admin = await a.json();
  const b = await fetch(`https://${ref}.supabase.co/storage/v1/bucket/v2-media`, {
    headers,
    signal: AbortSignal.timeout(10000),
    redirect: 'error',
  });
  const bucket = await b.json();
  const digest = (value) => createHash('sha256').update(value).digest('hex');
  Object.assign(report, {
    targetFingerprint: 'bcfd609e681801d3',
    adminSubjectSha256: digest(JSON.stringify(rows[0].id)),
    adminEmailSha256: digest(app.V2_ADMIN_EMAIL.trim().toLowerCase()),
    keyProjectVerified: true,
    providerKeyProvisioningOnly: true,
    adminApiStatus: a.status,
    adminIdMatches: admin.id === rows[0].id,
    adminEmailMatches: admin.email?.toLowerCase() === app.V2_ADMIN_EMAIL.toLowerCase(),
    adminConfirmed: !!admin.email_confirmed_at,
    bucketHttpStatus: b.status,
    bucketAbsent: b.status === 404 || String(bucket.statusCode) === '404',
  });
  if (
    a.status !== 200 ||
    !report.adminIdMatches ||
    !report.adminEmailMatches ||
    !report.adminConfirmed ||
    !report.bucketAbsent
  )
    throw Error('PROVIDER_GATE_FAILED');
  report.outcome = 'completed';
} catch (e) {
  report.outcome = 'failed';
  report.failure = {
    code: /^[A-Z0-9_]{2,60}$/.test(e.message ?? '') ? e.message : 'REVIEW_REQUIRED',
    detailsOmitted: true,
  };
  process.exitCode = 1;
} finally {
  await db?.end().catch(() => {});
  const path = `docs/infrastructure/b2-provider-readiness-${report.executedAt.replace(/[:.]/g, '-')}.json`;
  writeFileSync(path, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
  console.log(JSON.stringify({ outcome: report.outcome, path, writesPerformed: false }));
}
