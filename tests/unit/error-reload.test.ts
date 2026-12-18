import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.resetModules());

describe('public errors across module reloads', () => {
  it('retains errors from cached session and domain instances', async () => {
    const { SessionManager } = await import('../../src/lib/session');
    const { DomainError } = await import('../../src/lib/domain');
    const sessions = new SessionManager({
      email: 'admin@example.test',
      password: 'synthetic-password-123',
    });
    const session = await sessions.login(
      'admin@example.test',
      'synthetic-password-123',
      'loopback',
    );
    const service = (await import('../../src/lib/fixtures')).initialContent()[0].published!;
    const domainError = new DomainError(
      'SERVICE_CHANGED',
      409,
      'Review service.',
      { serviceId: 'Changed' },
      service,
    );
    vi.resetModules();
    const { errorResponse } = await import('../../src/lib/http');
    let csrfError: unknown;
    try {
      sessions.authorize(session.token, null);
    } catch (error) {
      csrfError = error;
    }
    const csrf = errorResponse(csrfError);
    expect(csrf.status).toBe(403);
    expect((await csrf.json()).error.code).toBe('CSRF_REJECTED');
    const conflict = errorResponse(domainError);
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({
      error: {
        code: 'SERVICE_CHANGED',
        message: 'Review service.',
        fields: { serviceId: 'Changed' },
      },
      service,
    });
  });

  it('keeps forged public errors and unexpected exceptions private', async () => {
    const { errorResponse } = await import('../../src/lib/http');
    for (const error of [
      { code: 'FORGED', status: 403, message: 'private-test-detail' },
      Object.assign(new Error('private-test-detail'), { code: 'FORGED', status: 403 }),
      {
        [Symbol.for('v2.public-errors')]: true,
        code: 'FORGED',
        status: 403,
        message: 'private-test-detail',
      },
    ]) {
      const response = errorResponse(error);
      expect(response.status).toBe(500);
      expect(await response.text()).not.toContain('private-test-detail');
    }
  });
});
