import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync, readFileSync, lstatSync, renameSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

const target = resolve('.env.local');
const reset = process.argv.slice(2).includes('--reset');
if (process.argv.slice(2).some((arg) => arg !== '--reset')) {
  console.error('Unsupported option. Use --reset only for an explicit local password reset.');
  process.exit(1);
}
if (existsSync(target)) {
  if (!reset) {
    console.log('Local environment already exists; no changes made.');
  } else {
    const stat = lstatSync(target);
    if (!stat.isFile() || stat.isSymbolicLink()) {
      console.error('Refusing to replace a non-regular environment file.');
      process.exit(1);
    }
    const source = readFileSync(target, 'utf8');
    const env = parseEnv(source);
    if (
      env.APP_MODE !== 'mock' ||
      env.ALLOW_LOCAL_MOCK !== '1' ||
      !env.LOCAL_ADMIN_EMAIL ||
      Object.values(env).some((value) => /[\r\n]/.test(value))
    ) {
      console.error(
        'Reset requires an explicitly configured mock environment and local administrator email. No changes made.',
      );
      process.exit(1);
    }
    const password = randomBytes(24).toString('base64url');
    const remaining = source.replace(
      /^[\t ]*(?:export[\t ]+)?LOCAL_ADMIN_PASSWORD[\t ]*=.*(?:\r?\n|$)/gm,
      '',
    );
    const temporary = resolve(`.env.local.${randomBytes(8).toString('hex')}.tmp`);
    writeFileSync(temporary, `${remaining.trimEnd()}\nLOCAL_ADMIN_PASSWORD=${password}\n`, {
      flag: 'wx',
      mode: 0o600,
    });
    renameSync(temporary, target);
    console.log(
      'Local password reset. Values were not printed. Restart the local server before signing in.',
    );
  }
} else {
  const password = randomBytes(24).toString('base64url');
  writeFileSync(
    target,
    `APP_MODE=mock\nALLOW_LOCAL_MOCK=1\nLOCAL_ADMIN_EMAIL=owner@local.test\nLOCAL_ADMIN_PASSWORD=${password}\n`,
    { flag: 'wx', mode: 0o600 },
  );
  console.log('Created ignored .env.local with unique local credentials. Values were not printed.');
}
