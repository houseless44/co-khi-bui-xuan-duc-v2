// Owner-authorized local demo tunnels; no global/account/router changes.
import { ngrokOrigin, ngrokArguments, tunnelEnvironment } from './demo-options.mjs';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { createWriteStream, existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { randomUUID, createHash } from 'node:crypto';
const root = resolve(import.meta.dirname, '..');
process.chdir(root);
const directory = resolve('.artifacts/demo');
mkdirSync(directory, { recursive: true });
const statePath = resolve(directory, 'state.json');
const stopPath = resolve(directory, 'stop.json');
const token = randomUUID();
const state = { pid: process.pid, token, status: 'starting', started: new Date().toISOString() };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2));
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const children = new Set();
let stopping = false;
function stop() {
  stopping = true;
  for (const child of children) child.kill();
}
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, stop);
process.on('exit', stop);
const watcher = setInterval(() => {
  try {
    if (JSON.parse(readFileSync(stopPath, 'utf8')).token === token) stop();
  } catch {
    /* No matching stop request. */
  }
}, 500);
const baseEnv = { ...process.env, ...parseEnv(readFileSync('.env.local', 'utf8')) };
const runtimeEnv = { ...baseEnv, NODE_ENV: 'production' };
for (const name of Object.keys(runtimeEnv))
  if (/^(B2_|SUPABASE_ACCESS_TOKEN|RENDER_API_KEY)/.test(name)) delete runtimeEnv[name];
function launch(file, args, name, env, silent = false) {
  const logPath = resolve(directory, name + '.log');
  // Truncate synchronously so URL discovery cannot consume a previous session's log.
  writeFileSync(logPath, '');
  const out = createWriteStream(logPath, { flags: 'a' });
  const child = spawn(file, args, {
    cwd: root,
    env,
    windowsHide: true,
    stdio: silent ? 'ignore' : ['ignore', 'pipe', 'pipe'],
  });
  children.add(child);
  child.stdout?.pipe(out, { end: false });
  child.stderr?.pipe(out, { end: false });
  child.on('error', stop);
  child.on('exit', () => {
    children.delete(child);
    out.end();
  });
  return child;
}
async function close(child) {
  if (child.exitCode !== null || child.signalCode) return;
  await new Promise((r) => {
    child.once('exit', r);
    child.kill();
  });
}
async function ready(child, origin) {
  for (let i = 0; i < 90; i++) {
    if (stopping || child.exitCode !== null || child.signalCode) throw Error('SERVER_STOPPED');
    try {
      const r = await fetch('http://127.0.0.1:3102/api/public/services', {
        headers: origin ? { host: new URL(origin).host } : {},
        signal: AbortSignal.timeout(2000),
      });
      if (r.status === 200 && (await r.json()).data?.length) return;
    } catch {
      /* Bounded readiness retry; never retries paid AI. */
    }
    await pause(1000);
  }
  throw Error('SERVER_NOT_READY');
}
try {
  save();
  const useNgrok = !process.argv.includes('--local-only') && process.argv.includes('--ngrok');
  const argument = (name) => process.argv[process.argv.indexOf(name) + 1];
  const pinnedOrigin = useNgrok ? ngrokOrigin(argument('--ngrok-origin')) : undefined;
  state.provider = process.argv.includes('--local-only')
    ? 'local'
    : useNgrok
      ? 'ngrok'
      : 'cloudflare';
  if (!existsSync('.next/BUILD_ID') || !existsSync('.local/ai-budget.sqlite'))
    throw Error('BUILD_OR_BUDGET_MISSING');
  if (
    baseEnv.APP_MODE !== 'supabase' ||
    baseEnv.V2_LIVE_APPROVED !== '1' ||
    baseEnv.RENDER ||
    baseEnv.VERCEL ||
    baseEnv.NETLIFY ||
    baseEnv.V2_HOSTED_APPROVED ||
    baseEnv.V2_NGROK_APPROVED ||
    baseEnv.V2_NGROK_ORIGIN ||
    baseEnv.V2_QUICK_TUNNEL_APPROVED ||
    baseEnv.V2_QUICK_TUNNEL_ORIGIN
  )
    throw Error('RUNTIME_FLAGS_REJECTED');
  await new Promise((ok, reject) => {
    const probe = createServer();
    probe.once('error', () => reject(Error('PORT_3102_IN_USE')));
    probe.listen(3102, '127.0.0.1', () => probe.close(ok));
  });
  let binary;
  if (!process.argv.includes('--local-only')) {
    binary = useNgrok ? argument('--ngrok-binary') : resolve('.cache/cloudflared/cloudflared.exe');
    if (!binary || !existsSync(binary)) throw Error('TUNNEL_BINARY_MISSING');
    if (
      !useNgrok &&
      createHash('sha256').update(readFileSync(binary)).digest('hex') !==
        'd0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba'
    )
      throw Error('CLOUDFLARED_CHECKSUM_REJECTED');
  }
  const next = resolve('node_modules/next/dist/bin/next');
  let app = launch(
    process.execPath,
    [next, 'start', '--hostname', '127.0.0.1', '--port', '3102'],
    'preflight',
    runtimeEnv,
  );
  await ready(app);
  if (process.argv.includes('--local-only')) {
    state.status = 'local-running';
    save();
    while (!stopping && app.exitCode === null && !app.signalCode) await pause(500);
  } else {
    for (const [path, method, origin, expected] of [
      ['/api/admin/content', 'GET', 'http://127.0.0.1:3102', 401],
      ['/api/chat', 'POST', 'https://attacker.test', 403],
      ['/api/contact-requests', 'POST', 'https://attacker.test', 403],
      ['/api/contact-requests', 'POST', 'http://127.0.0.1:3102', 422],
    ]) {
      const r = await fetch('http://127.0.0.1:3102' + path, {
        method,
        headers: { origin, 'content-type': 'application/json' },
        ...(method === 'POST' ? { body: '{}' } : {}),
        signal: AbortSignal.timeout(10000),
      });
      if (r.status !== expected) throw Error('PREFLIGHT_SECURITY_FAILED');
    }
    await close(app);
    if (stopping) throw Error('STOP_REQUESTED');
    state.status = 'security-preflight-passed';
    save();
    // The upstream is closed while acquiring the URL; no application is exposed yet.
    const tunnelEnv = tunnelEnvironment(process.env);
    const tunnel = launch(
      binary,
      useNgrok
        ? ngrokArguments(pinnedOrigin)
        : [
            'tunnel',
            '--no-autoupdate',
            '--config',
            resolve(directory, 'cloudflared.yml'),
            '--url',
            'http://127.0.0.1:3102',
            '--protocol',
            'http2',
            '--metrics',
            '127.0.0.1:0',
          ],
      'tunnel',
      tunnelEnv,
      useNgrok,
    );
    let origin = pinnedOrigin;
    if (useNgrok) {
      let verified = false;
      for (let i = 0; i < 20 && !stopping; i++) {
        if (tunnel.exitCode !== null || tunnel.signalCode) throw Error('NGROK_START_FAILED');
        try {
          const response = await fetch('http://127.0.0.1:4040/api/tunnels', {
            signal: AbortSignal.timeout(1000),
          });
          const endpoints = (await response.json()).tunnels;
          verified =
            endpoints?.length === 1 &&
            endpoints[0].public_url === pinnedOrigin &&
            endpoints[0].config?.addr === 'http://127.0.0.1:3102' &&
            endpoints[0].config?.inspect === false;
          if (verified) break;
        } catch {
          /* Bounded metadata-only check; never reads captured requests. */
        }
        await pause(500);
      }
      if (!verified) throw Error('NGROK_CONFIG_REJECTED');
    }
    for (let i = 0; !origin && i < 90; i++) {
      if (stopping || tunnel.exitCode !== null || tunnel.signalCode) throw Error('TUNNEL_STOPPED');
      const logPath = resolve(directory, 'tunnel.log');
      const log = existsSync(logPath) ? readFileSync(logPath, 'utf8') : '';
      origin = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com\b/)?.[0];
      if (origin) break;
      await pause(1000);
    }
    if (!origin) throw Error('TUNNEL_URL_UNAVAILABLE');
    app = launch(
      process.execPath,
      [next, 'start', '--hostname', '127.0.0.1', '--port', '3102'],
      'website',
      {
        ...runtimeEnv,
        ...(useNgrok
          ? { V2_NGROK_APPROVED: '1', V2_NGROK_ORIGIN: origin }
          : { V2_QUICK_TUNNEL_APPROVED: '1', V2_QUICK_TUNNEL_ORIGIN: origin }),
      },
    );
    await ready(app, origin);
    state.status = 'waiting-for-public-https';
    state.url = origin;
    save();
    let publicReady = false;
    for (let i = 0; i < 30 && !stopping; i++) {
      if (tunnel.exitCode !== null || tunnel.signalCode) break;
      try {
        const response = await fetch(origin + '/api/health/ready', {
          redirect: 'error',
          signal: AbortSignal.timeout(3000),
        });
        if (response.status === 200 && (await response.json()).status === 'ready') {
          publicReady = true;
          break;
        }
      } catch {
        /* DNS propagation and edge connectivity are not application readiness. */
      }
      await pause(2000);
    }
    if (!publicReady) throw Error('PUBLIC_HTTPS_NOT_READY');
    state.status = 'running';
    state.url = origin;
    save();
    console.log('Demo URL: ' + origin);
    while (
      !stopping &&
      app.exitCode === null &&
      !app.signalCode &&
      tunnel.exitCode === null &&
      !tunnel.signalCode
    )
      await pause(500);
  }
} catch (error) {
  state.status = 'failed';
  state.reason = /^[A-Z0-9_]+$/.test(error.message) ? error.message : 'DEMO_START_FAILED';
  if (state.reason === 'PUBLIC_HTTPS_NOT_READY' && !stopping) {
    for (const child of [...children]) await close(child);
    try {
      const local = launch(
        process.execPath,
        [
          resolve('node_modules/next/dist/bin/next'),
          'start',
          '--hostname',
          '127.0.0.1',
          '--port',
          '3102',
        ],
        'website',
        runtimeEnv,
      );
      await ready(local);
      state.status = 'local-running';
      state.failedUrl = state.url;
      delete state.url;
      save();
      while (!stopping && local.exitCode === null && !local.signalCode) await pause(500);
    } catch {
      state.status = 'failed';
      state.reason = 'LOCAL_RECOVERY_FAILED';
    }
  }
} finally {
  clearInterval(watcher);
  for (const child of [...children]) await close(child);
  if (state.status !== 'failed') state.status = 'stopped';
  save();
}
