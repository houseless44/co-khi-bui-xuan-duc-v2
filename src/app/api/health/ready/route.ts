import { json } from '@/lib/http';
import { assertHostedConfigurationReady } from '@/lib/runtime-readiness';
export const dynamic = 'force-dynamic';
export function GET() {
  try {
    assertHostedConfigurationReady();
    return json({ status: 'ready', scope: 'configuration' });
  } catch {
    return json({ status: 'not-ready' }, 503);
  }
}
