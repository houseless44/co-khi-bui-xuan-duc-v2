import 'server-only';
import { hostedOrigin, runtimeMode } from './runtime';
import { getDatabaseRuntime } from './database-runtime';
import { authRuntimeConfig } from './auth-runtime';
import { getLiveMediaService } from './media-runtime';

/** Configuration readiness only: no provider calls or writes on health probes.
 * End-to-end DB/Auth/Storage readiness remains a release smoke-test gate. */
export function assertHostedConfigurationReady() {
  if (runtimeMode() !== 'supabase' || !hostedOrigin()) throw new Error('NOT_READY');
  authRuntimeConfig(process.env);
  getDatabaseRuntime();
  getLiveMediaService();
}
