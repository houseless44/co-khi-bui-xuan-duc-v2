/** Test targets are always loopback. A separate port preserves Owner's mock state. */
export function resolveE2eOrigin(port: string | undefined = process.env.V2_E2E_PORT) {
  const selected = port ?? '3002';
  if (!/^[1-9][0-9]{3,4}$/.test(selected) || Number(selected) > 65535 || Number(selected) < 1024)
    throw new Error('V2_E2E_PORT must be a valid unprivileged loopback port');
  return `http://127.0.0.1:${selected}`;
}
export const testOrigin = resolveE2eOrigin();
