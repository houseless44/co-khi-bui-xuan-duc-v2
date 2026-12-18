import { expect, it } from 'vitest';
import { createAdmission } from '../../src/lib/hosted-admission';
import { readBoundedBody } from '../../src/lib/http';

it('bounds simultaneous work and releases capacity on failure, without trusting client headers', async () => {
  const admit = createAdmission({ concurrent: 1, perMinute: 3 });
  let finish!: () => void;
  const active = admit(
    () =>
      new Promise<void>((r) => {
        finish = r;
      }),
  );
  await expect(admit(async () => 2)).rejects.toMatchObject({ status: 429 });
  finish();
  await active;
  await expect(
    admit(async () => {
      throw new Error('failure');
    }),
  ).rejects.toThrow('failure');
  await expect(admit(async () => 3)).resolves.toBe(3);
  await expect(admit(async () => 4)).rejects.toMatchObject({ status: 429 });
});
it('rolls windows without dropping in-flight work or accepting backwards clock resets', async () => {
  let now = 100_000;
  const admit = createAdmission({ concurrent: 1, perMinute: 1 }, () => now);
  let finish!: () => void;
  const active = admit(
    () =>
      new Promise<void>((r) => {
        finish = r;
      }),
  );
  now += 60_000;
  await expect(admit(async () => 2)).rejects.toMatchObject({ status: 429 });
  finish();
  await active;
  await expect(admit(async () => 2)).resolves.toBe(2);
  now -= 60_000;
  await expect(admit(async () => 3)).rejects.toMatchObject({ status: 429 });
});
it('terminates and cancels a stalled body instead of holding an admission slot indefinitely', async () => {
  let cancelled = false;
  const body = new ReadableStream<Uint8Array>({
    cancel() {
      cancelled = true;
    },
  });
  const request = new Request('http://localhost', {
    method: 'POST',
    body,
    duplex: 'half',
  } as RequestInit);
  await expect(readBoundedBody(request, 32, 20)).rejects.toMatchObject({ status: 408 });
  expect(cancelled).toBe(true);
});
it('bounds a chunked body independently of Content-Length', async () => {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new Uint8Array(20));
      c.enqueue(new Uint8Array(20));
      c.close();
    },
  });
  const request = new Request('http://localhost', {
    method: 'POST',
    body,
    duplex: 'half',
  } as RequestInit);
  await expect(readBoundedBody(request, 32)).rejects.toMatchObject({ status: 413 });
});
