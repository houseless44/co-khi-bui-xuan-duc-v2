// Offline review packaging only. Never reads .env, connects or applies resources.
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { buildCandidate, SOURCE_PATHS } from './build-b2-candidate.mjs';
import { buildStorageArtifact } from './build-b2-storage.mjs';
import { buildBootstrapArtifact } from './build-b2-bootstrap.mjs';

const hash = (value) => createHash('sha256').update(value).digest('hex');
const bindingsPath = 'docs/infrastructure/b2-target-bindings-2026-11-18.json';
const b = JSON.parse(await readFile(bindingsPath, 'utf8'));
const preflight = JSON.parse(await readFile(b.preflightPath, 'utf8'));
const providerPath = 'docs/infrastructure/b2-provider-readiness-2026-11-18T13-14-53-387Z.json';
const provider = JSON.parse(await readFile(providerPath, 'utf8'));
const providerAgeMs = Date.now() - Date.parse(provider.executedAt);
if (
  provider.outcome !== 'completed' ||
  provider.writesPerformed !== false ||
  provider.targetFingerprint !== b.targetFingerprint ||
  provider.adminSubjectSha256 !== b.adminSubjectSha256 ||
  provider.adminEmailSha256 !== b.adminEmailSha256 ||
  !Number.isFinite(providerAgeMs) ||
  providerAgeMs < 0 ||
  providerAgeMs > 24 * 60 * 60 * 1000 ||
  !provider.keyProjectVerified ||
  provider.adminApiStatus !== 200 ||
  !provider.adminIdMatches ||
  !provider.adminEmailMatches ||
  !provider.adminConfirmed ||
  !provider.bucketAbsent
)
  throw Error('Provider read-only gate failed');
if (
  b.projectName !== 'dacs2-contact-test' ||
  b.provisionerRole !== 'postgres' ||
  b.targetFingerprint !== 'bcfd609e681801d3' ||
  b.database !== 'postgres' ||
  preflight.outcome !== 'completed' ||
  preflight.writesPerformed !== false ||
  preflight.target.fingerprint !== b.targetFingerprint ||
  !preflight.target.cliNameReferenceMatch ||
  !preflight.checks.tlsVerified ||
  preflight.metadata.schemas.some((r) => r.schema === 'v2') ||
  preflight.metadata.roles.some((r) => r.rolname.startsWith('v2_')) ||
  preflight.metadata.bucketCollision.matches !== 0 ||
  preflight.metadata.identityBindings.adminMatches !== 1 ||
  preflight.metadata.identityBindings.readerCollision ||
  !preflight.metadata.identityBindings.admin[0].confirmed ||
  preflight.metadata.identityBindings.admin[0].deleted ||
  preflight.metadata.identityBindings.admin[0].banned ||
  !preflight.metadata.providerCapabilities.storagePolicyGrant
)
  throw Error('Target preflight gate not satisfied');
if (
  b.adminSubjectSha256 !== preflight.metadata.identityBindings.admin[0].subjectSha256 ||
  b.adminEmailSha256 !== preflight.metadata.identityBindings.adminEmailSha256 ||
  b.readerEmailSha256 !== preflight.metadata.identityBindings.readerEmailSha256
)
  throw Error('Identity binding drift');
const sources = Object.fromEntries(
  await Promise.all(SOURCE_PATHS.map(async (p) => [p, await readFile(p, 'utf8')])),
);
const core = buildCandidate(sources, b);
const storage = buildStorageArtifact(
  await readFile('supabase/drafts/v2-storage-policy-template.sql', 'utf8'),
  await readFile('supabase/drafts/v2-storage-containment.sql', 'utf8'),
  { ...b, coreContractSha256: core.manifest.contractSha256 },
);
const bootstrap = buildBootstrapArtifact({
  ...b,
  coreContractSha256: core.manifest.contractSha256,
});
const output = '.artifacts/b2-review-20261118';
await mkdir(output, { recursive: true });
const artifacts = [];
for (const [name, sql] of [
  ['01-core-apply.sql', core.applySql],
  ['02-storage-apply.sql', storage.applySql],
  ['03-bootstrap.sql', bootstrap.applySql],
  ['90-storage-containment.sql', storage.containmentSql],
  ['91-core-containment.sql', core.containmentSql],
]) {
  const path = `${output}/${name}`;
  await writeFile(path, sql);
  artifacts.push({ path, sha256: hash(sql) });
}
const providerPlan = {
  targetFingerprint: b.targetFingerprint,
  privilegedAccess: {
    method: 'Supabase CLI projects api-keys for the independently verified project only',
    sensitiveKey: 'service_role',
    handling: 'memory only; never stdout, logs, Git or website runtime',
    status: 'OWNER_AUTHORIZED_GET_READINESS_PASSED; HOSTED_WRITES_AWAIT_FINAL_MANIFEST_APPROVAL',
    beforeAnyWrite: [
      'Revalidate the independently verified project and perform only the approved GET checks for the designated admin and v2-media bucket',
      'Use this token for the listed provider provisioning operations only after final manifest approval; never use it in website runtime',
      'Abort on authority/target/binding/collision mismatch; no alternate credential or privilege escalation',
    ],
  },
  operations: [
    {
      id: 'link-existing-admin',
      method: 'READ_AND_BIND_ONLY',
      identity: { subjectSha256: b.adminSubjectSha256, emailSha256: b.adminEmailSha256 },
      mutateProviderAccount: false,
    },
    {
      id: 'create-reader',
      sdk: 'auth.admin.createUser',
      body: {
        id: b.readerSubject,
        email: { localSecretRef: 'B2_MEDIA_READER_EMAIL', sha256: b.readerEmailSha256 },
        password: { generatedLocally: '48 random bytes base64url; isolated credential state' },
        email_confirm: true,
        role: 'authenticated',
        app_metadata: { v2_infrastructure: true },
      },
      reconciliation:
        'On unknown result GET the exact requested UUID and match email hash + marker; never create another identity automatically',
    },
    {
      id: 'create-private-bucket',
      sdk: 'storage.createBucket',
      name: 'v2-media',
      options: {
        public: false,
        fileSizeLimit: 2097152,
        allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      },
      reconciliation:
        'GET exact bucket and match all properties; unknown/pre-existing conflicting resource blocks execution',
    },
  ],
  containment: {
    order: [
      'quiesce V2',
      'Storage containment',
      'core containment',
      'disable LOGIN on only the three ledger-owned V2 runtime roles',
      'ban only newly created reader after verifying UUID/email hash/marker',
    ],
    retained: [
      'all V1 resources',
      'existing admin provider account and unrelated provider sessions',
      'V2 rows, snapshots, revisions, ledger, bucket and objects',
    ],
    deleteOperations: [],
  },
};
const planPath = `${output}/provider-plan.json`;
const providerText = JSON.stringify(providerPlan, null, 2) + '\n';
await writeFile(planPath, providerText);
artifacts.push({ path: planPath, sha256: hash(providerText) });
const sourcePaths = [
  ...SOURCE_PATHS,
  'supabase/drafts/v2-storage-policy-template.sql',
  'supabase/drafts/v2-storage-containment.sql',
  'scripts/build-b2-candidate.mjs',
  'scripts/build-b2-storage.mjs',
  'scripts/build-b2-bootstrap.mjs',
  'scripts/build-b2-review-package.mjs',
  'scripts/b2-provisioning-preflight.mjs',
  'scripts/b2-provider-readiness.mjs',
  providerPath,
  'docs/evidence/b2-provisioning-preflight-2026-11-18.md',
  bindingsPath,
  b.preflightPath,
  'src/lib/fixtures.ts',
  'src/lib/article-fixtures.ts',
];
const manifest = {
  version: 'b2-review-20261118-01',
  status: 'READY_FOR_FINAL_OWNER_APPROVAL',
  writesPerformed: false,
  target: {
    projectName: b.projectName,
    fingerprint: b.targetFingerprint,
    database: b.database,
    schema: 'v2',
    provisionerRole: b.provisionerRole,
  },
  bindings: {
    adminSubjectSha256: b.adminSubjectSha256,
    adminEmailSha256: b.adminEmailSha256,
    readerSubject: b.readerSubject,
    readerEmailSha256: b.readerEmailSha256,
  },
  coreContractSha256: core.manifest.contractSha256,
  storageContractSha256: storage.manifest.contractSha256,
  sources: await Promise.all(
    sourcePaths.map(async (path) => ({ path, sha256: hash(await readFile(path)) })),
  ),
  artifacts,
  executionOrder: [
    'fresh read-only preflight and compare V1/catalog hashes',
    'revalidate the verified project and the explicitly authorized provisioning GET checks',
    'verify final artifact checksums and obtain final Owner artifact/target approval',
    'core apply and exact ledger/ACL checks',
    'Storage apply and exact ledger/policy/ACL checks',
    'provider create-reader/create-private-bucket with journal',
    'guarded admin/reader/media bootstrap',
    'three dedicated runtime LOGIN/CONNECT with locally generated credentials and verified parameter-log redaction',
    'isolated live website profile on loopback; no hosting',
    'approved fixture import through CMS with UUID mapping; no copy of Owner mock rows',
    'synthetic CMS/contact/M2/Auth/Storage/permissions/concurrency canaries',
    'restart persistence/recovery rehearsal and V1 metadata comparison',
    'review evidence, then select Supabase runtime only if gates pass',
  ],
  blockers: [
    'Live runtime/Auth/Storage/concurrency/restart/recovery evidence is pending execution after approval; any failed gate blocks runtime activation and completion',
  ],
  boundaries: {
    finalOwnerApprovalRequired: true,
    hosting: false,
    paidOpenAI: false,
    resourceCleanup: false,
    v1Writes: false,
    resetDatabase: false,
    privilegeEscalation: false,
    privilegedWebsiteRuntime: false,
  },
};
const path = 'docs/infrastructure/b2-review-manifest-2026-11-18.json';
const text = JSON.stringify(manifest, null, 2) + '\n';
await writeFile(path, text);
console.log(
  JSON.stringify({
    status: manifest.status,
    path,
    manifestSha256: hash(text),
    artifacts: artifacts.length,
    writesPerformed: false,
  }),
);
