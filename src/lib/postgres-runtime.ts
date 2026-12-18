import type { TransactionClient } from './postgres-transactions';
import { AppError, isPublicError } from './errors';

export interface RuntimeConnection extends TransactionClient {
  release(destroy: boolean): void;
}
export interface RuntimePool {
  connect(): Promise<RuntimeConnection>;
}

/** Pool must be server-owned, dedicated to this authority, with bounded connect/query
 * timeouts and verified TLS configured by the caller. No env, network or fallback here.
 * This check supplements, and does not replace, exact object ACL/ownership preflight.
 */
export async function withRuntimeConnection<T>(
  pool: RuntimePool,
  authority: { role: string; ownerRole: string; additionalForbiddenRoles?: readonly string[] },
  operation: (connection: TransactionClient) => Promise<T>,
): Promise<T> {
  let client: RuntimeConnection | undefined;
  let discard = true;
  try {
    if (
      !/^[a-z][a-z0-9_]{0,62}$/.test(authority.role) ||
      !/^[a-z][a-z0-9_]{0,62}$/.test(authority.ownerRole) ||
      authority.role === authority.ownerRole ||
      (authority.additionalForbiddenRoles ?? []).some(
        (role) => !/^[a-z][a-z0-9_]{0,62}$/.test(role) || role === authority.role,
      )
    ) {
      throw new Error('Invalid runtime authority configuration');
    }
    client = await pool.connect();
    const { rows } = await client.query(
      `SELECT current_user::text AS current_role,
      session_user::text AS session_role,
      (r.rolsuper OR r.rolbypassrls OR r.rolcreaterole OR r.rolcreatedb OR r.rolreplication) AS privileged,
      (pg_catalog.pg_has_role(current_user, $1, 'MEMBER') OR EXISTS(
        SELECT 1 FROM unnest($2::text[]) forbidden(role_name)
        WHERE pg_catalog.pg_has_role(current_user,forbidden.role_name,'MEMBER')
      )) AS member_of_owner
      FROM pg_catalog.pg_roles r WHERE r.rolname=current_user`,
      [authority.ownerRole, authority.additionalForbiddenRoles ?? []],
    );
    const row = rows[0];
    if (
      rows.length !== 1 ||
      row.current_role !== authority.role ||
      row.session_role !== authority.role ||
      row.privileged !== false ||
      row.member_of_owner !== false
    ) {
      throw new Error('Runtime authority rejected');
    }
    const result = await operation(client);
    discard = false;
    return result;
  } catch (error) {
    // Trusted business errors retain the existing public contract. Raw provider/DB
    // errors and uncertain COMMIT outcomes never include DSNs, bindings or retries.
    if (isPublicError(error)) throw error;
    throw new AppError('DATABASE_UNAVAILABLE', 503, 'Kết nối dữ liệu chưa khả dụng.');
  } finally {
    client?.release(discard);
  }
}
