// Browser regression owns its build, servers and synthetic state. Never attach to
// or stop Owner's port 3000. Credentials exist only in child process environments.
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdir, copyFile } from 'node:fs/promises';
import { createServer } from 'node:net';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const runRoot = resolve(
  root,
  '.artifacts',
  `e2e-isolated-${Date.now()}-${randomBytes(4).toString('hex')}`,
);
const buildRoot = resolve(runRoot, 'app');
const env = {
  ...process.env,
  APP_MODE: 'mock',
  ALLOW_LOCAL_MOCK: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  LOCAL_ADMIN_EMAIL: 'e2e@example.test',
  LOCAL_ADMIN_PASSWORD: randomBytes(32).toString('base64url'),
};
const next = resolve(root, 'node_modules/next/dist/bin/next');
const playwright = resolve(root, 'node_modules/@playwright/test/cli.js');
const children = new Set();
let interrupted = false;
const stopping = new WeakMap();
function launch(script, args, cwd, childEnv = env) {
  if (interrupted) throw new Error('Isolated run was cancelled');
  const child = spawn(process.execPath, [script, ...args], {
    cwd,
    env: childEnv,
    stdio: 'inherit',
    windowsHide: true,
  });
  children.add(child);
  const completion = new Promise((resolveDone, reject) => {
    child.once('error', () => reject(new Error('Isolated child process could not start')));
    child.once('exit', (code) => {
      children.delete(child);
      if (code === 0) resolveDone();
      else reject(new Error('Isolated child process failed'));
    });
  });
  // Server completion is normally observed during teardown, including early failure.
  completion.catch(() => {});
  return { child, completion };
}
async function unusedPort() {
  const socket = createServer();
  await new Promise((done, reject) => {
    socket.once('error', reject);
    socket.listen(0, '127.0.0.1', done);
  });
  const address = socket.address();
  if (!address || typeof address === 'string') throw new Error('No loopback test port');
  const port = address.port;
  await new Promise((done, reject) => socket.close((error) => (error ? reject(error) : done())));
  return port;
}
async function ready(child, port) {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) throw new Error('Isolated server exited before readiness');
    try {
      const response = await fetch(`http://127.0.0.1:${port}/`, {
        signal: AbortSignal.timeout(3000),
        redirect: 'error',
      });
      await response.body?.cancel();
      if (response.ok) return;
    } catch {}
    await new Promise((done) => setTimeout(done, 250));
  }
  throw new Error('Isolated server readiness timed out');
}
async function stop(child) {
  if (stopping.has(child)) return stopping.get(child);
  const completion = stopOwnedTree(child);
  stopping.set(child, completion);
  return completion;
}
async function stopOwnedTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = new Promise((done) => child.once('exit', done));
  if (process.platform === 'win32') {
    // Only this runner's live child PID/tree; never enumerate or kill by node name/port.
    await new Promise((done) => {
      const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
      });
      killer.once('error', () => {
        child.kill();
        done();
      });
      killer.once('exit', done);
    });
  } else child.kill();
  let timeout;
  await Promise.race([
    exited,
    new Promise((done) => {
      timeout = setTimeout(done, 5000);
    }),
  ]);
  clearTimeout(timeout);
  if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
}
for (const [signal, exitCode] of [
  ['SIGINT', 130],
  ['SIGTERM', 143],
]) {
  process.once(signal, () => {
    if (interrupted) return;
    interrupted = true;
    void Promise.allSettled([...children].map(stop)).finally(() => process.exit(exitCode));
  });
}
try {
  if (process.argv.length > 2)
    throw new Error('Use test:e2e:direct for custom Playwright arguments');
  await mkdir(buildRoot, { recursive: true });
  for (const path of [
    'src',
    'public',
    'package.json',
    'package-lock.json',
    'tsconfig.json',
    'next.config.ts',
    'postcss.config.mjs',
    'next-env.d.ts',
  ])
    await cp(resolve(root, path), resolve(buildRoot, path), {
      recursive: true,
      errorOnExist: true,
      force: false,
    });
  await launch(next, ['build', '--webpack'], buildRoot).completion;
  // Separate instances preserve the production 10 attempts/15min policy while
  // preventing unrelated tests from sharing exhausted login counters or mutations.
  for (let shard = 1; shard <= 2; shard++) {
    const port = await unusedPort();
    const server = launch(
      next,
      ['start', '--hostname', '127.0.0.1', '--port', String(port)],
      buildRoot,
    );
    try {
      await ready(server.child, port);
      await launch(playwright, ['test', `--shard=${shard}/2`], root, {
        ...env,
        V2_E2E_PORT: String(port),
      }).completion;
      await copyFile(
        resolve(root, '.artifacts/browser-results.json'),
        resolve(runRoot, `shard-${shard}.json`),
      );
    } finally {
      await stop(server.child);
    }
  }
  console.log(`Isolated browser regression passed; evidence: ${runRoot}`);
} catch {
  console.error(
    'Isolated browser regression failed. Inspect child test/build output; Owner server was not selected.',
  );
  process.exitCode = 1;
} finally {
  await Promise.allSettled([...children].map(stop));
}
