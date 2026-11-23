// Prepared for a later approved B3 deployment. Never reads local env files itself.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const env = process.env;
const port = Number(env.PORT);
if (
  env.RENDER !== 'true' ||
  env.APP_MODE !== 'supabase' ||
  env.V2_HOSTED_APPROVED !== '1' ||
  env.V2_LIVE_APPROVED !== '1' ||
  !env.RENDER_SERVICE_ID ||
  env.V2_RENDER_SERVICE_ID !== env.RENDER_SERVICE_ID ||
  !Number.isInteger(port) ||
  port < 1024 ||
  port > 65535
) {
  console.error('Hosted start refused: explicit service approval and valid PORT required.');
  process.exit(1);
}
const next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const child = spawn(
  process.execPath,
  [next, 'start', '--hostname', '0.0.0.0', '--port', String(port)],
  {
    stdio: 'inherit',
    windowsHide: true,
  },
);
// Next handles SIGTERM/SIGINT and drains requests; never enumerate other Node PIDs.
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => child.kill(signal));
child.once('error', () => {
  console.error('Hosted process unavailable.');
  process.exitCode = 1;
});
child.once('exit', (code) => {
  process.exitCode = code ?? 1;
});
