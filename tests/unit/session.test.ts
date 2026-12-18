import { describe, expect, it } from 'vitest';
import { SessionManager } from '../../src/lib/session';

const credentials = { email: 'admin@example.test', password: 'local-test-password-long-enough' };
describe('local server session boundary', () => {
  it('rejects credentials outside the supported input limit at configuration time', () => {
    expect(
      () => new SessionManager({ email: credentials.email, password: 'a'.repeat(257) }),
    ).toThrow();
  });
  it('rejects multibyte CSRF input with a controlled 403 error', async () => {
    const manager = new SessionManager(credentials);
    const result = await manager.login(credentials.email, credentials.password, 'client');
    try {
      manager.authorize(result.token, 'é'.repeat(result.csrfToken.length));
      throw new Error('Accepted bad CSRF');
    } catch (error) {
      expect(error).toMatchObject({ status: 403 });
    }
  });
  it('rejects wrong credentials without disclosing account existence', async () => {
    const manager = new SessionManager(credentials);
    await expect(manager.login(credentials.email, 'incorrect', 'client')).rejects.toMatchObject({
      status: 401,
    });
    await expect(
      manager.login('other@example.test', credentials.password, 'client'),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('uses an opaque token, validates csrf, and revokes logout', async () => {
    const manager = new SessionManager(credentials);
    const result = await manager.login(credentials.email, credentials.password, 'client');
    expect(result.token).not.toContain(credentials.email);
    expect(manager.verify(result.token)).toMatchObject({ csrfToken: result.csrfToken });
    expect(() => manager.authorize(result.token, 'wrong-token')).toThrow();
    expect(manager.authorize(result.token, result.csrfToken)).toBeTruthy();
    manager.revoke(result.token);
    expect(manager.verify(result.token)).toBeNull();
  });
  it('expires idle sessions and never extends the absolute boundary', async () => {
    let time = 0;
    const manager = new SessionManager({ ...credentials, clock: () => time });
    const first = await manager.login(credentials.email, credentials.password, 'client');
    time = 30 * 60_000 + 1;
    expect(manager.verify(first.token)).toBeNull();
    time = 0;
    const second = await manager.login(credentials.email, credentials.password, 'other');
    for (let index = 1; index < 16; index++) {
      time = index * 29 * 60_000;
      expect(manager.verify(second.token)).not.toBeNull();
    }
    time = 8 * 60 * 60_000 + 1;
    expect(manager.verify(second.token)).toBeNull();
  });
  it('limits repeated login attempts and recovers after the window', async () => {
    let time = 0;
    const manager = new SessionManager({ ...credentials, clock: () => time });
    for (let index = 0; index < 10; index++)
      await manager.login('no@example.test', 'wrong', 'client').catch(() => {});
    await expect(
      manager.login(credentials.email, credentials.password, 'client'),
    ).rejects.toMatchObject({ status: 429 });
    time = 15 * 60_000 + 1;
    expect(
      (await manager.login(credentials.email, credentials.password, 'client')).token,
    ).toBeTruthy();
  });
});
