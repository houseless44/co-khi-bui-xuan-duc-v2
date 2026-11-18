import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const routeState = vi.hoisted(() => ({ token: '', verify: vi.fn() }));
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: routeState.token }) }),
}));
vi.mock('../../src/lib/auth-runtime', () => ({
  verifyAdmin: (token: string, csrf?: string) => routeState.verify(token, csrf),
}));
vi.mock('../../src/lib/database-runtime', () => ({ getDatabaseRuntime: () => ({ dal }) }));
vi.mock('../../src/lib/media', () => ({ assertMediaReference: async () => {} }));
import { POST as createContentRoute } from '../../src/app/api/admin/content/route';
import { PATCH as mutateContentRoute } from '../../src/app/api/admin/content/[id]/route';
import { POST as submitContactRoute } from '../../src/app/api/contact-requests/route';
import { GET as listRequestsRoute } from '../../src/app/api/admin/requests/route';
import { PostgresDal } from '../../src/lib/postgres-dal';
import { createDurableAuthService } from '../../src/lib/durable-auth-service';
import { withRuntimeConnection, type RuntimePool } from '../../src/lib/postgres-runtime';

let db: PGlite;
let reset = Promise.resolve();
let leased = false;
let transactionOpen = false;
const adminId = randomUUID();
const subject = randomUUID();
type FixtureRole =
  'v2_admin_runtime' | 'v2_public_runtime' | 'v2_session_runtime' | 'v2_operation_owner';

// One embedded database, one lease at a time. This is SQL/DTO integration,
// not a native multi-backend, pool transport, or concurrency rehearsal.
function pool(role: FixtureRole): RuntimePool {
  return {
    async connect() {
      await reset;
      expect(leased).toBe(false);
      leased = true;
      await db.exec(`SET SESSION AUTHORIZATION ${role}`);
      let released = false;
      return {
        async query<T extends Record<string, unknown>>(sql: string, values?: readonly unknown[]) {
          expect(released).toBe(false);
          const result = await db.query<T>(sql, values ? [...values] : undefined);
          if (sql.startsWith('BEGIN')) transactionOpen = true;
          if (sql === 'COMMIT' || sql === 'ROLLBACK') transactionOpen = false;
          return result;
        },
        release() {
          expect(released).toBe(false);
          released = true;
          leased = false;
          // RuntimeConnection.release is synchronous. Queue cleanup, and await
          // it before lending the shared embedded connection again.
          reset = db.exec('RESET SESSION AUTHORIZATION').then(() => undefined);
        },
      };
    },
  };
}
const adminPool = pool('v2_admin_runtime');
const publicPool = pool('v2_public_runtime');
const sessionPool = pool('v2_session_runtime');
const fingerprint = { fingerprintKey: randomBytes(32), fingerprintKeyVersion: 'fixture-v1' };
const dal = new PostgresDal(
  {
    admin: { pool: adminPool, role: 'v2_admin_runtime' },
    public: { pool: publicPool, role: 'v2_public_runtime' },
  },
  fingerprint,
);
const draft = (slug: string) => ({
  title: 'Welding consultation',
  slug,
  summary: 'Discuss the requested work',
  description: 'Survey the location before agreeing on construction.',
  category: 'Metalwork',
  image: '/images/workshop.jpg',
  scope: [],
  sections: [],
  faqs: [],
});
const loginInput = {
  email: 'admin@example.test',
  password: 'synthetic-password',
  trustedClient: 'loopback-fixture',
};
function auth(providerSubject = subject) {
  const assertHttpBoundary = () => {
    expect(leased).toBe(false);
    expect(transactionOpen).toBe(false);
  };
  const credentials = () => ({
    subject: providerSubject,
    accessToken: 'fake-access',
    refreshToken: 'fake-refresh',
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  });
  const provider = {
    password: vi.fn(async () => {
      assertHttpBoundary();
      return credentials();
    }),
    refresh: vi.fn(async () => {
      assertHttpBoundary();
      return credentials();
    }),
    getUser: vi.fn(async () => {
      assertHttpBoundary();
      return providerSubject;
    }),
    signOutLocal: vi.fn(async () => {
      assertHttpBoundary();
    }),
  };
  const service = createDurableAuthService({
    withConnection: (operation) =>
      withRuntimeConnection(
        sessionPool,
        {
          role: 'v2_session_runtime',
          ownerRole: 'v2_schema_owner',
          additionalForbiddenRoles: ['v2_operation_owner'],
        },
        operation,
      ),
    keyring: { activeVersion: 'fixture-v1', keys: new Map([['fixture-v1', randomBytes(32)]]) },
    limiterKeys: [{ version: 'fixture-v1', key: randomBytes(32) }],
    provider,
  });
  return { service, provider };
}

beforeAll(async () => {
  db = await PGlite.create();
  await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  for (const file of [
    'v2-isolated-schema.sql',
    'v2-authority-contract.sql',
    'v2-content-operations.sql',
    'v2-session-operations.sql',
    'v2-media-operations.sql',
  ]) {
    const sql = await readFile(`supabase/drafts/${file}`, 'utf8');
    expect(sql.trimEnd().endsWith('ROLLBACK;')).toBe(true);
    await db.exec(sql.replace(/ROLLBACK;\s*$/, 'COMMIT;'));
  }
  await db.query(
    "INSERT INTO v2.designated_admin(id,provider,provider_subject,active) VALUES ($1,'supabase',$2,true)",
    [adminId, subject],
  );
  await db.query(
    "INSERT INTO v2.static_media_allowlist(path,source_reference) VALUES('/images/workshop.jpg','synthetic integration fixture')",
  );
}, 30_000);
afterAll(async () => {
  await reset;
  await db?.close();
});

it('logs in, publishes, submits once and manages immutable snapshots across draft edits and lifecycle changes', async () => {
  const { service } = auth();
  const context = await service.login(loginInput);
  expect(await service.verify(context.token, context.csrfToken)).toEqual({
    adminId,
    csrfToken: context.csrfToken,
  });
  let content = await dal.createContent(context, 'service', draft('dal-contract-service'));
  expect(content).toMatchObject({ visibility: 'draft', version: 1, published: null });
  content = await dal.saveContent(context, content.id, content.version, {
    ...content.draft,
    summary: 'Published scope',
  });
  content = await dal.publishContent(context, content.id, content.version);
  const [publication] = await dal.publicContent('service');
  expect(publication).toEqual(content.published);
  expect(publication).not.toHaveProperty('draft');
  const input = {
    name: 'Synthetic customer',
    phone: '0912345678',
    serviceId: content.id,
    serviceRevision: publication.revision,
    description: 'Discuss a gate',
    location: '',
    timeframe: '',
  };
  const key = randomUUID();
  const receipt = await dal.submitContact(input, key);
  expect(Object.keys(receipt).sort()).toEqual(['createdAt', 'receipt']);
  expect(await dal.submitContact(input, key)).toEqual(receipt);
  await expect(
    dal.submitContact({ ...input, description: 'Changed request' }, key),
  ).rejects.toMatchObject({ code: 'IDEMPOTENCY_CONFLICT', status: 409 });
  const listing = await dal.listContacts(context.token);
  expect(listing.total).toBe(1);
  const contact = await dal.getContact(context.token, listing.items[0].id);
  expect(contact).toMatchObject({
    receipt: receipt.receipt,
    phone: '+84912345678',
    status: 'new',
    serviceSnapshot: { id: content.id, revision: publication.revision, title: publication.title },
  });
  const updated = await dal.updateContact(context, contact.id, contact.version, 'contacted');
  expect(updated).toMatchObject({
    version: contact.version + 1,
    status: 'contacted',
    serviceSnapshot: contact.serviceSnapshot,
  });
  content = await dal.saveContent(context, content.id, content.version, {
    ...content.draft,
    title: 'Unpublished replacement',
  });
  expect(await dal.publicContent('service')).toEqual([publication]);
  content = await dal.publishContent(context, content.id, content.version);
  await expect(dal.submitContact(input, randomUUID())).rejects.toMatchObject({
    code: 'SERVICE_CHANGED',
    status: 409,
    service: content.published,
  });
  const rechecked = await dal.submitContact(
    { ...input, serviceRevision: content.published!.revision },
    randomUUID(),
  );
  expect(rechecked.receipt).not.toBe(receipt.receipt);
  content = await dal.transitionContent(context, content.id, content.version, 'hide');
  expect(await dal.publicContent('service')).toEqual([]);
  expect(await dal.submitContact(input, key)).toEqual(receipt);
  content = await dal.transitionContent(context, content.id, content.version, 'trash');
  content = await dal.transitionContent(context, content.id, content.version, 'restore');
  expect(content).toMatchObject({ visibility: 'draft', published: null, deletedAt: null });
  expect(await dal.publicContent('service')).toEqual([]);
  expect((await dal.getContact(context.token, contact.id)).serviceSnapshot).toEqual(
    contact.serviceSnapshot,
  );
  expect(await service.logout(context.token, context.csrfToken)).toEqual({
    providerCleanup: 'complete',
  });
  await expect(dal.getContent(context.token, content.id)).rejects.toMatchObject({ status: 401 });
});

it('rejects forged CSRF and non-admin identity without permitting runtime table CRUD', async () => {
  const { service } = auth();
  const context = await service.login(loginInput);
  await expect(service.verify(context.token, 'forged')).rejects.toMatchObject({
    code: 'CSRF_REJECTED',
    status: 403,
  });
  await expect(
    dal.createContent(
      { ...context, csrfToken: randomBytes(32).toString('base64url') },
      'service',
      draft('forged-csrf'),
    ),
  ).rejects.toMatchObject({ status: 401 });
  const outsider = auth(randomUUID());
  await expect(outsider.service.login(loginInput)).rejects.toMatchObject({ status: 401 });
  expect(outsider.provider.signOutLocal).toHaveBeenCalledOnce();
  for (const runtime of [adminPool, publicPool]) {
    const connection = await runtime.connect();
    try {
      await expect(connection.query('SELECT * FROM v2.contact_requests')).rejects.toThrow();
      await expect(
        connection.query("UPDATE v2.content_items SET visibility='hidden'"),
      ).rejects.toThrow();
      await expect(connection.query('DELETE FROM v2.contact_requests')).rejects.toThrow();
    } finally {
      connection.release(false);
    }
  }
  // Permission failures do not poison the next lease or change its identity.
  expect(await dal.publicContent('service')).toEqual([]);
});

it('fails closed before operations when a pool supplies an owner identity instead of its runtime identity', async () => {
  const unsafe = new PostgresDal(
    {
      admin: { pool: pool('v2_operation_owner'), role: 'v2_admin_runtime' },
      public: { pool: publicPool, role: 'v2_public_runtime' },
    },
    fingerprint,
  );
  await expect(
    unsafe.listContent(randomBytes(32).toString('base64url'), 'service'),
  ).rejects.toMatchObject({ code: 'DATABASE_UNAVAILABLE', status: 503 });
  expect(await dal.publicContent('service')).toEqual([]);
});

it('runs real Next route handlers through durable Auth and DAL SQL without fixture fallback', async () => {
  vi.stubEnv('APP_MODE', 'supabase');
  vi.stubEnv('V2_LIVE_APPROVED', '1');
  const { service } = auth();
  const context = await service.login(loginInput);
  routeState.token = context.token;
  routeState.verify.mockImplementation((token: string, csrf?: string) =>
    service.verify(token, csrf),
  );
  const request = (path: string, method: string, payload?: unknown, csrf = context.csrfToken) =>
    new Request(`http://127.0.0.1:3008${path}`, {
      method,
      headers: {
        origin: 'http://127.0.0.1:3008',
        'Content-Type': 'application/json',
        'x-csrf-token': csrf,
        'Idempotency-Key': 'route-integration-key-0001',
      },
      ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
    });
  try {
    const denied = await createContentRoute(
      request(
        '/api/admin/content',
        'POST',
        { kind: 'service', draft: draft('route-rejected') },
        'invalid',
      ),
    );
    expect(denied.status).toBe(403);
    const created = await createContentRoute(
      request('/api/admin/content', 'POST', { kind: 'service', draft: draft('route-welding') }),
    );
    expect(created.status).toBe(200);
    const row = (await created.json()).data;
    const published = await mutateContentRoute(
      request(`/api/admin/content/${row.id}`, 'PATCH', { action: 'publish', version: row.version }),
      { params: Promise.resolve({ id: row.id }) },
    );
    expect(published.status).toBe(200);
    const publication = (await published.json()).data.published;
    const payload = {
      name: 'Route fixture',
      phone: '0901234567',
      serviceId: row.id,
      serviceRevision: publication.revision,
      description: 'Synthetic route integration',
      location: '',
      timeframe: '',
    };
    const first = await submitContactRoute(request('/api/contact-requests', 'POST', payload));
    const replay = await submitContactRoute(request('/api/contact-requests', 'POST', payload));
    expect(first.status).toBe(200);
    expect(await replay.json()).toEqual(await first.json());
    const listed = await listRequestsRoute(request('/api/admin/requests', 'GET'));
    expect(listed.status).toBe(200);
    expect(
      (await listed.json()).data.some(
        (item: { serviceSnapshot: { id: string } }) => item.serviceSnapshot.id === row.id,
      ),
    ).toBe(true);
  } finally {
    vi.unstubAllEnvs();
  }
});
