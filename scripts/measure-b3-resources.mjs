// LOCAL ONLY. No env files, provider credentials, deployment or arbitrary targets.
// Usage: node scripts/measure-b3-resources.mjs [--requests=24] [--concurrency=2]
import { fork, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { createServer } from 'node:http';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { crc32 } from 'node:zlib';

const self = fileURLToPath(import.meta.url);
const root = fileURLToPath(new URL('../', import.meta.url));
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export function padPng(png) {
  const chunk = Buffer.alloc(MAX_IMAGE_BYTES - png.length, 120);
  if (chunk.length < 21) throw new Error('PNG fixture exceeds padding budget');
  chunk.writeUInt32BE(chunk.length - 12, 0);
  chunk.write('tEXt', 4);
  chunk.write('Comment\0', 8);
  chunk.writeUInt32BE(crc32(chunk.subarray(4, -4)), chunk.length - 4);
  return Buffer.concat([png.subarray(0, -12), chunk, png.subarray(-12)]);
}
export function mockEnvironment(source = process.env) {
  const env = {};
  for (const key of ['PATH', 'Path', 'SystemRoot', 'WINDIR', 'TEMP', 'TMP'])
    if (source[key]) env[key] = source[key];
  return {
    ...env,
    APP_MODE: 'mock',
    ALLOW_LOCAL_MOCK: '1',
    NODE_ENV: 'production',
    NEXT_TELEMETRY_DISABLED: '1',
    LOCAL_ADMIN_EMAIL: 'b3@example.test',
    LOCAL_ADMIN_PASSWORD: randomBytes(32).toString('base64url'),
  };
}
export function validateOptions(args) {
  const result = { requests: 24, concurrency: 2 };
  for (const arg of args) {
    const match = /^--(requests|concurrency)=(\d+)$/.exec(arg);
    if (!match) throw new Error('Only bounded requests/concurrency options are supported');
    result[match[1]] = Number(match[2]);
  }
  if (
    result.requests < 1 ||
    result.requests > 100 ||
    result.concurrency < 1 ||
    result.concurrency > 8
  )
    throw new Error('Requests must be 1..100 and concurrency 1..8');
  return result;
}
export function summarize(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p) => (sorted.length ? sorted[Math.ceil(sorted.length * p) - 1] : null);
  return { count: sorted.length, p50Ms: rank(0.5), p95Ms: rank(0.95), maxMs: rank(1) };
}

async function worker() {
  // All RSS observations originate inside this owned child; no PID enumeration.
  let peak = 0;
  let samples = 0;
  const sample = () => {
    peak = Math.max(peak, process.memoryUsage().rss);
    samples++;
  };
  const timer = setInterval(sample, 25);
  sample();
  const next = (await import('next')).default;
  const sharp = (await import('sharp')).default;
  const app = next({ dev: false, dir: process.cwd(), hostname: '127.0.0.1', port: 0 });
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  await new Promise((done, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', done);
  });
  process.send({ type: 'ready', port: server.address().port });
  process.on('message', async (message) => {
    if (message.type === 'snapshot') {
      sample();
      process.send({
        type: 'snapshot',
        memory: {
          sampledPeakRssBytes: peak,
          highWaterRssBytes: process.resourceUsage().maxRSS * 1024,
          samples,
          intervalMs: 25,
        },
      });
      return;
    }
    if (message.type !== 'measure') return;
    try {
      // Valid PNG, exact 2 MiB via ancillary tEXt metadata, 20MP decode boundary.
      // Metadata is stripped by the same rotate/resize/WebP pipeline as media.ts.
      const png = await sharp({
        create: { width: 5000, height: 4000, channels: 3, background: '#806040' },
      })
        .png()
        .toBuffer();
      let input = padPng(png);
      if (input.length !== MAX_IMAGE_BYTES) throw new Error('Fixture size mismatch');
      // High-entropy photographic-size input complements the padded decode ceiling.
      const jpeg = await sharp(randomBytes(2000 * 1500 * 3), {
        raw: { width: 2000, height: 1500, channels: 3 },
      })
        .jpeg({ quality: 65 })
        .toBuffer();
      if (jpeg.length > MAX_IMAGE_BYTES) throw new Error('JPEG fixture exceeds budget');
      const times = [];
      await Promise.all(
        Array.from({ length: message.concurrency }, async () => {
          for (let i = 0; i < 2; i++) {
            const start = performance.now();
            await sharp(i === 0 ? input : jpeg, {
              limitInputPixels: 20_000_000,
              failOn: 'warning',
              animated: false,
            })
              .rotate()
              .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
              .webp({ quality: 82 })
              .toBuffer();
            times.push(performance.now() - start);
            sample();
          }
        }),
      );
      input = null;
      sample();
      process.send({
        type: 'result',
        image: {
          bytes: MAX_IMAGE_BYTES,
          width: 5000,
          height: 4000,
          fixture: 'exact 2 MiB 20MP padded PNG plus high-entropy 3MP JPEG',
          jpegBytes: jpeg.length,
          latency: summarize(times),
        },
        memory: {
          sampledPeakRssBytes: peak,
          highWaterRssBytes: process.resourceUsage().maxRSS * 1024,
          samples,
          intervalMs: 25,
        },
      });
    } catch {
      process.send({ type: 'failed' });
    }
  });
  process.on('disconnect', () => {
    clearInterval(timer);
    server.close();
    void app.close().finally(() => process.exit());
  });
}

async function capabilities(env) {
  const result = {
    cgroup: { status: 'unavailable on this platform' },
    docker: 'unavailable',
    enforced512MiB: false,
  };
  if (process.platform === 'linux') {
    try {
      // Current namespace only; not evidence of an exclusive workload cgroup.
      const values = {};
      for (const name of ['memory.max', 'memory.current', 'memory.peak']) {
        const value = (await readFile(`/sys/fs/cgroup/${name}`, 'utf8')).trim();
        if (/^(max|\d+)$/.test(value)) values[name] = value;
      }
      result.cgroup = { status: 'v2 namespace counters; shared scope possible', values };
    } catch {
      result.cgroup = { status: 'v2 namespace counters unavailable; v1 not measured' };
    }
  }
  result.docker = await new Promise((done) => {
    const child = spawn('docker', ['--version'], {
      env,
      stdio: 'ignore',
      windowsHide: true,
      timeout: 3000,
    });
    child.once('error', () => done('CLI unavailable'));
    child.once('exit', (code) =>
      done(code === 0 ? 'CLI available; daemon/container not tested' : 'CLI unavailable'),
    );
  });
  return result;
}

async function stopOwned(child) {
  if (!child?.pid || child.exitCode !== null || child.signalCode !== null) return;
  if (process.platform === 'win32') {
    await new Promise((done) => {
      const killer = spawn('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], {
        stdio: 'ignore',
        windowsHide: true,
        timeout: 5000,
      });
      killer.once('error', () => {
        child.kill('SIGKILL');
        done();
      });
      killer.once('exit', done);
    });
  } else {
    // Both launches own a detached process group; no global process lookup.
    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {
      child.kill('SIGKILL');
    }
  }
}

async function main() {
  const options = validateOptions(process.argv.slice(2));
  const runRoot = resolve(
    root,
    '.artifacts',
    `b3-resources-${Date.now()}-${randomBytes(4).toString('hex')}`,
  );
  const appRoot = resolve(runRoot, 'app');
  const env = mockEnvironment();
  const report = {
    schemaVersion: 1,
    status: 'failed',
    profile: 'local-mock-only',
    platform: process.platform,
    node: process.version,
    options,
    startedAt: new Date().toISOString(),
    limits: [
      'Single owned Node RSS including native sharp; excludes build, sampler, OS and other processes',
      'No live Auth/DB/Storage, network hosting, TLS/proxy, upload route or provider latency tested',
      'Short synthetic load; padded PNG and random JPEG are not representative of every 2 MiB photo',
      'RSS sampling may miss brief spikes; high-water includes startup and fixture generation',
      'Image workload mirrors decoding pipeline directly; concurrency >1 bypasses hosted media admission',
      'No 512 MiB acceptance claim: no exclusive Linux cgroup limit or OOM/release overlap test',
    ],
  };
  let child;
  let build;
  const stop = () => Promise.all([stopOwned(build), stopOwned(child)]);
  const interrupt = () => {
    void stop();
    process.exitCode = 130;
  };
  process.once('SIGINT', interrupt);
  process.once('SIGTERM', interrupt);
  await mkdir(appRoot, { recursive: true });
  try {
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
      await cp(resolve(root, path), resolve(appRoot, path), {
        recursive: true,
        force: false,
        errorOnExist: true,
      });
    // No .env files are copied or read. Only the freshly built isolated tree is started.
    await new Promise((done, reject) => {
      build = spawn(
        process.execPath,
        [resolve(root, 'node_modules/next/dist/bin/next'), 'build', '--webpack'],
        {
          cwd: appRoot,
          env,
          stdio: 'ignore',
          windowsHide: true,
          detached: process.platform !== 'win32',
        },
      );
      const timeout = setTimeout(() => {
        void stopOwned(build);
        reject(new Error('build timeout'));
      }, 240000);
      build.once('error', () => {
        clearTimeout(timeout);
        reject(new Error('build'));
      });
      build.once('exit', (code) => {
        clearTimeout(timeout);
        if (code === 0) done();
        else reject(new Error('build'));
      });
    });
    await access(resolve(appRoot, '.next/BUILD_ID'));
    report.capabilities = await capabilities(env);
    child = fork(self, ['--worker'], {
      cwd: appRoot,
      env,
      execArgv: [],
      silent: true,
      windowsHide: true,
      detached: process.platform !== 'win32',
    });
    // Discard child logs (may contain runtime internals); report only allowlisted metrics.
    child.stdout.resume();
    child.stderr.resume();
    const pending = new Map();
    child.on('message', (message) => pending.get(message.type)?.(message));
    const receive = (type) =>
      new Promise((done, reject) => {
        const timer = setTimeout(() => reject(new Error('worker timeout')), 60000);
        const finish = (value) => {
          clearTimeout(timer);
          pending.delete(type);
          done(value);
        };
        pending.set(type, finish);
        child.once('exit', () => {
          clearTimeout(timer);
          reject(new Error('worker exited'));
        });
        child.once('error', () => {
          clearTimeout(timer);
          reject(new Error('worker launch'));
        });
        pending.set('failed', () => {
          clearTimeout(timer);
          reject(new Error('worker workload'));
        });
      });
    const { port } = await receive('ready');
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('port');
    const measurement = receive('result');
    measurement.catch(() => {});
    child.send({ type: 'measure', concurrency: options.concurrency });
    const latencies = [];
    let index = 0;
    await Promise.all(
      Array.from({ length: options.concurrency }, async () => {
        while (index++ < options.requests) {
          const start = performance.now();
          const response = await fetch(`http://127.0.0.1:${port}/`, {
            redirect: 'error',
            signal: AbortSignal.timeout(15000),
          });
          await response.arrayBuffer();
          if (!response.ok) throw new Error('request');
          latencies.push(performance.now() - start);
        }
      }),
    );
    const measured = await measurement;
    report.http = { route: '/', latency: summarize(latencies) };
    report.image = measured.image;
    const snapshot = receive('snapshot');
    child.send({ type: 'snapshot' });
    report.memory = (await snapshot).memory;
    report.status = 'measured';
  } catch {
    report.failure =
      'Local build/server/workload failed or timed out; no raw child output retained';
    process.exitCode = 1;
  } finally {
    await stop();
    process.removeListener('SIGINT', interrupt);
    process.removeListener('SIGTERM', interrupt);
    report.finishedAt = new Date().toISOString();
    await writeFile(resolve(runRoot, 'report.json'), JSON.stringify(report, null, 2), {
      mode: 0o600,
    });
    console.log(
      `B3 local resource measurement: ${report.status}; ${resolve(runRoot, 'report.json')}`,
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  const run = process.argv[2] === '--worker' && process.send ? worker : main;
  void run().catch(() => {
    console.error('B3 local runner failed; no raw error retained');
    process.exitCode = 1;
  });
}
