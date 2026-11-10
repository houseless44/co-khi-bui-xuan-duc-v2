import { randomBytes } from 'node:crypto';
import { existsSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const target = resolve('.env.local');
if (existsSync(target)) {
  console.log('Local environment already exists; no changes made.');
} else {
  const password = randomBytes(24).toString('base64url');
  writeFileSync(
    target,
    `APP_MODE=mock\nALLOW_LOCAL_MOCK=1\nLOCAL_ADMIN_EMAIL=owner@local.test\nLOCAL_ADMIN_PASSWORD=${password}\n`,
    { flag: 'wx', mode: 0o600 },
  );
  console.log('Created ignored .env.local with unique local credentials. Values were not printed.');
}
