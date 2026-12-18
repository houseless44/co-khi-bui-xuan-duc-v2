import { afterEach, expect, it, vi } from 'vitest';
vi.mock('server-only', () => ({}));
const mocks = vi.hoisted(() => ({ set: vi.fn(), login: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => ({ set: mocks.set }) }));
vi.mock('../../src/lib/auth-runtime', () => ({ loginAdmin: mocks.login }));
import { POST } from '../../src/app/api/admin/login/route';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});
function configure() {
  for (const [name, value] of Object.entries({
    APP_MODE: 'supabase',
    V2_LIVE_APPROVED: '1',
    RENDER: 'true',
    RENDER_SERVICE_ID: 'srv-fixture',
    V2_RENDER_SERVICE_ID: 'srv-fixture',
    RENDER_EXTERNAL_HOSTNAME: 'v2-fixture.onrender.com',
    V2_PUBLIC_ORIGIN: 'https://v2-fixture.onrender.com',
    V2_HOSTED_APPROVED: '1',
    V2_HOSTED_CLIENT_POLICY: 'global-demo',
  }))
    vi.stubEnv(name, value);
}
function request(origin: string) {
  return new Request('http://localhost:10000/api/admin/login', {
    method: 'POST',
    headers: { host: 'v2-fixture.onrender.com', origin, 'content-type': 'application/json' },
    body: JSON.stringify({ email: 'fixture@example.test', password: 'fixture' }),
  });
}
it('sets a Secure opaque cookie behind internal HTTP without exposing the token to the response', async () => {
  configure();
  mocks.login.mockResolvedValue({ token: 'fixture-token', csrfToken: 'fixture-csrf' });
  const input = request('https://v2-fixture.onrender.com');
  const response = await POST(input);
  expect(response.status).toBe(200);
  expect(mocks.login).toHaveBeenCalledWith('fixture@example.test', 'fixture', input);
  expect(mocks.set).toHaveBeenCalledWith(
    'v2-admin-session',
    'fixture-token',
    expect.objectContaining({
      secure: true,
      httpOnly: true,
      sameSite: 'strict',
      path: '/',
      maxAge: 28800,
    }),
  );
  expect(await response.text()).not.toContain('fixture-token');
});
it('denies a cross-origin login before Auth/provider access or cookie mutation', async () => {
  configure();
  const response = await POST(request('https://attacker.test'));
  expect(response.status).toBe(403);
  expect(mocks.login).not.toHaveBeenCalled();
  expect(mocks.set).not.toHaveBeenCalled();
});
