import { describe, expect, it } from 'vitest';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { parseEnv } from 'node:util';
import { mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const script = resolve('scripts/setup-local.mjs');
function sandbox() {
  mkdirSync('.artifacts/account-tests', { recursive: true });
  return mkdtempSync(resolve('.artifacts/account-tests/run-'));
}
function execute(cwd: string, args: string[] = []) {
  return spawnSync(process.execPath, [script, ...args], { cwd, encoding: 'utf8' });
}
describe('local account setup and explicit reset', () => {
  it('refuses multiline configuration without changing embedded password-looking text', () => {
    const dir = sandbox();
    const env =
      'APP_MODE=mock\nALLOW_LOCAL_MOCK=1\nLOCAL_ADMIN_EMAIL=owner@local.test\nOTHER_SECRET="line1\nLOCAL_ADMIN_PASSWORD=embedded\nline3"\nLOCAL_ADMIN_PASSWORD=existing-test-value\n';
    writeFileSync(join(dir, '.env.local'), env);
    const result = execute(dir, ['--reset']);
    expect(result.status).not.toBe(0);
    expect(readFileSync(join(dir, '.env.local'), 'utf8')).toBe(env);
    expect(result.stdout + result.stderr).not.toContain('embedded');
  });
  it('preserves an existing file unless reset is explicitly requested', () => {
    const dir = sandbox();
    const env =
      'APP_MODE=mock\nALLOW_LOCAL_MOCK=1\nLOCAL_ADMIN_EMAIL=owner@local.test\nLOCAL_ADMIN_PASSWORD=private-test-value-existing\nEXTRA_SETTING=unchanged\n';
    writeFileSync(join(dir, '.env.local'), env);
    expect(execute(dir).status).toBe(0);
    expect(readFileSync(join(dir, '.env.local'), 'utf8')).toBe(env);
    const result = execute(dir, ['--reset']);
    expect(result.status).toBe(0);
    const next = parseEnv(readFileSync(join(dir, '.env.local'), 'utf8'));
    expect(next.LOCAL_ADMIN_PASSWORD).not.toBe('private-test-value-existing');
    expect(next.LOCAL_ADMIN_PASSWORD?.length ?? 0).toBeGreaterThanOrEqual(32);
    expect(next.EXTRA_SETTING).toBe('unchanged');
    expect(next.LOCAL_ADMIN_EMAIL).toBe('owner@local.test');
    expect(result.stdout + result.stderr).not.toContain(next.LOCAL_ADMIN_PASSWORD);
  });
  it('refuses reset for a non-mock environment and never prints existing secrets', () => {
    const dir = sandbox();
    const env = 'APP_MODE=live\nLOCAL_ADMIN_PASSWORD=private-test-value-existing\n';
    writeFileSync(join(dir, '.env.local'), env);
    const result = execute(dir, ['--reset']);
    expect(result.status).not.toBe(0);
    expect(readFileSync(join(dir, '.env.local'), 'utf8')).toBe(env);
    expect(result.stdout + result.stderr).not.toContain('private-test-value-existing');
  });
});
