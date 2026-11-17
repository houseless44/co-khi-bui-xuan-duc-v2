import 'server-only';
import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { AppError, isPublicError } from './errors';
import type { TransactionClient } from './postgres-transactions';
import {
  openSessionSecret,
  sealSessionSecret,
  type SessionKeyring,
  type SessionSecret,
} from './session-envelope';

type Credentials = Omit<SessionSecret, 'csrfToken'>;
export type SessionConnectionRunner = <T>(
  operation: (client: TransactionClient) => Promise<T>,
) => Promise<T>;
const unavailable = () =>
  new AppError('AUTH_UNAVAILABLE', 503, 'Không thể xác minh phiên lúc này.');
const unauthenticated = () =>
  new AppError('UNAUTHENTICATED', 401, 'Phiên không hợp lệ. Vui lòng đăng nhập lại.');
const sha256 = (value: string) => createHash('sha256').update(value).digest();
function tokenDigest(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw unauthenticated();
  return sha256(token);
}

/** Caller exclusively leases this connection; never pass a pool query or nested transaction.
 * No provider HTTP may execute inside the operation callback.
 */
async function transaction<T>(client: TransactionClient, operation: () => Promise<T>): Promise<T> {
  try {
    await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
    await client.query('SET LOCAL search_path = pg_catalog');
    await client.query("SET LOCAL statement_timeout = '5s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '5s'");
    const result = await operation();
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch {
      /* Caller must discard an uncertain connection. */
    }
    if (isPublicError(error)) throw error;
    throw unavailable();
  }
}

/** Locks admin first, then session. Business operations must use this same ordering
 * and retain binding checks in their own transaction; this is not route wiring.
 */
async function lockedSession(
  client: TransactionClient,
  digest: Uint8Array,
  allowExpiredRefreshLease = false,
): Promise<Record<string, unknown>> {
  const identity = (
    await client.query(
      `SELECT a.id,a.auth_epoch FROM v2.designated_admin a
    JOIN v2.server_sessions s ON s.admin_id=a.id WHERE s.token_digest=$1 AND a.active FOR SHARE OF a`,
      [digest],
    )
  ).rows[0];
  if (!identity) throw unauthenticated();
  const session = (
    await client.query(
      `SELECT s.admin_id,s.admin_epoch,s.csrf_digest,s.secret_envelope,s.key_version,
      s.idle_expires_at,s.absolute_expires_at,s.revoked_at,s.refresh_lease_id,
      s.refresh_lease_expires_at,s.refresh_generation
    FROM v2.server_sessions s WHERE s.token_digest=$1 FOR UPDATE`,
      [digest],
    )
  ).rows[0];
  if (!session) throw unauthenticated();
  // Evaluate wall-clock permission only AFTER the row-lock wait, not at BEGIN.
  const timing = (
    await client.query(
      `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
    SELECT ($1::timestamptz>stamp.at AND $2::timestamptz>stamp.at) AS valid,
      ($3::timestamptz>stamp.at) AS lease_valid FROM stamp`,
      [session.idle_expires_at, session.absolute_expires_at, session.refresh_lease_expires_at],
    )
  ).rows[0];
  if (
    session.revoked_at !== null ||
    timing.valid !== true ||
    (!allowExpiredRefreshLease &&
      session.refresh_lease_id !== null &&
      timing.lease_valid !== true) ||
    !Number.isSafeInteger(Number(session.admin_epoch)) ||
    !Number.isSafeInteger(Number(identity.auth_epoch)) ||
    String(session.admin_epoch) !== String(identity.auth_epoch)
  )
    throw unauthenticated();
  return { ...session, lease_valid: timing.lease_valid };
}

export async function createDurableSession(
  client: TransactionClient,
  input: { providerSubject: string; credentials: Credentials },
  keyring: SessionKeyring,
) {
  if (!input.providerSubject || input.providerSubject.length > 200) throw unauthenticated();
  const token = randomBytes(32).toString('base64url');
  const csrfToken = randomBytes(32).toString('base64url');
  const digest = sha256(token);
  await transaction(client, async () => {
    const admin = (
      await client.query(
        `SELECT id,auth_epoch FROM v2.designated_admin
      WHERE provider='supabase' AND provider_subject=$1 AND active
      AND to_timestamp($2)>clock_timestamp() FOR SHARE`,
        [input.providerSubject, input.credentials.expiresAt],
      )
    ).rows[0];
    if (!admin) throw unauthenticated();
    const sealed = sealSessionSecret(
      keyring,
      { sessionDigest: digest.toString('hex'), adminId: String(admin.id) },
      { ...input.credentials, csrfToken },
    );
    const inserted = await client.query(
      `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
      INSERT INTO v2.server_sessions
      (token_digest,admin_id,admin_epoch,csrf_digest,secret_envelope,key_version,created_at,last_seen_at,idle_expires_at,absolute_expires_at)
      SELECT $1,$2,$3,$4,$5,$6,stamp.at,stamp.at,stamp.at+interval '30 minutes',stamp.at+interval '8 hours'
      FROM stamp WHERE to_timestamp($7)>stamp.at RETURNING token_digest`,
      [
        digest,
        admin.id,
        admin.auth_epoch,
        sha256(csrfToken),
        sealed.envelope,
        sealed.keyVersion,
        input.credentials.expiresAt,
      ],
    );
    if (!inserted.rows.length) throw unauthenticated();
  });
  return { token, csrfToken };
}

export async function verifyDurableSession(
  client: TransactionClient,
  token: string,
  csrfToken?: string,
) {
  const digest = tokenDigest(token);
  return transaction(client, async () => {
    const row = await lockedSession(client, digest);
    if (csrfToken !== undefined) {
      const expected = Buffer.from(row.csrf_digest as Uint8Array);
      if (
        csrfToken.length > 128 ||
        expected.length !== 32 ||
        !timingSafeEqual(expected, sha256(csrfToken))
      )
        throw new AppError('CSRF_REJECTED', 403, 'Không xác minh được thao tác.');
    }
    const touched = await client.query(
      `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
      UPDATE v2.server_sessions SET last_seen_at=stamp.at,
      idle_expires_at=LEAST(stamp.at+interval '30 minutes',absolute_expires_at),version=version+1 FROM stamp
      WHERE token_digest=$1 AND idle_expires_at>stamp.at AND absolute_expires_at>stamp.at RETURNING token_digest`,
      [digest],
    );
    if (!touched.rows.length) throw unauthenticated();
    return { adminId: String(row.admin_id), adminEpoch: Number(row.admin_epoch) };
  });
}

/** SECRET server material, only for orchestration. Never serialize this result.
 * An in-flight refresh cannot lend potentially rotated provider credentials.
 */
export async function readDurableSessionSecret(
  client: TransactionClient,
  token: string,
  keyring: SessionKeyring,
) {
  const digest = tokenDigest(token);
  return transaction(client, async () => {
    const row = await lockedSession(client, digest);
    if (row.refresh_lease_id !== null)
      throw new AppError('REFRESH_IN_PROGRESS', 409, 'Phiên đang được làm mới.');
    const identity = (
      await client.query('SELECT provider_subject FROM v2.designated_admin WHERE id=$1', [
        row.admin_id,
      ])
    ).rows[0];
    if (!identity) throw unauthenticated();
    const secret = openSessionSecret(
      keyring,
      { sessionDigest: digest.toString('hex'), adminId: String(row.admin_id) },
      { envelope: row.secret_envelope as Uint8Array, keyVersion: String(row.key_version) },
    );
    return { adminId: String(row.admin_id), providerSubject: String(identity.provider_subject), secret };
  });
}

async function revoke(client: TransactionClient, digest: Uint8Array) {
  await client.query(
    `UPDATE v2.server_sessions SET revoked_at=COALESCE(revoked_at,clock_timestamp()),
    version=version+1,refresh_generation=refresh_generation+1,refresh_lease_id=NULL,refresh_lease_expires_at=NULL WHERE token_digest=$1`,
    [digest],
  );
}
export async function revokeDurableSession(client: TransactionClient, token: string) {
  const digest = tokenDigest(token);
  await transaction(client, () => revoke(client, digest));
}

/** SECRET claim; internal server orchestration only. Never accept it from HTTP or serialize it. */
export interface SessionRefreshClaim {
  digest: Uint8Array;
  adminId: string;
  generation: string;
  leaseId: string;
  credentials: SessionSecret;
}
export async function claimSessionRefresh(
  client: TransactionClient,
  token: string,
  keyring: SessionKeyring,
): Promise<SessionRefreshClaim> {
  const digest = tokenDigest(token);
  const claim = await transaction(client, async () => {
    const row = await lockedSession(client, digest, true);
    if (row.refresh_lease_id) {
      if (row.lease_valid === true)
        throw new AppError('REFRESH_IN_PROGRESS', 409, 'Phiên đang được làm mới.');
      // Provider may have rotated its token before a worker died: never reclaim/replay blindly.
      await revoke(client, digest);
      return null;
    }
    const credentials = openSessionSecret(
      keyring,
      { sessionDigest: digest.toString('hex'), adminId: String(row.admin_id) },
      {
        envelope: row.secret_envelope as Uint8Array,
        keyVersion: String(row.key_version),
      },
    );
    const leaseId = randomUUID();
    const updated = (
      await client.query(
        `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
      UPDATE v2.server_sessions SET refresh_generation=refresh_generation+1,
      refresh_lease_id=$2,refresh_lease_expires_at=LEAST(stamp.at+interval '30 seconds',absolute_expires_at),
      version=version+1 FROM stamp WHERE token_digest=$1 AND idle_expires_at>stamp.at AND absolute_expires_at>stamp.at
      RETURNING refresh_generation`,
        [digest, leaseId],
      )
    ).rows[0];
    if (!updated) throw unauthenticated();
    return {
      digest,
      adminId: String(row.admin_id),
      generation: String(updated.refresh_generation),
      leaseId,
      credentials,
    };
  });
  if (!claim) throw unauthenticated();
  return claim;
}

export async function completeSessionRefresh(
  client: TransactionClient,
  claim: SessionRefreshClaim,
  credentials: Credentials,
  keyring: SessionKeyring,
) {
  await transaction(client, async () => {
    const row = await lockedSession(client, claim.digest);
    if (
      row.admin_id !== claim.adminId ||
      row.refresh_lease_id !== claim.leaseId ||
      String(row.refresh_generation) !== claim.generation ||
      row.lease_valid !== true ||
      !Buffer.from(row.csrf_digest as Uint8Array).equals(sha256(claim.credentials.csrfToken))
    )
      throw unauthenticated();
    const expiry = (
      await client.query('SELECT to_timestamp($1)>clock_timestamp() AS valid', [
        credentials.expiresAt,
      ])
    ).rows[0];
    if (expiry?.valid !== true) throw unauthenticated();
    const sealed = sealSessionSecret(
      keyring,
      { sessionDigest: Buffer.from(claim.digest).toString('hex'), adminId: claim.adminId },
      {
        ...credentials,
        csrfToken: claim.credentials.csrfToken,
      },
    );
    const completed = await client.query(
      `UPDATE v2.server_sessions SET secret_envelope=$2,key_version=$3,
      refresh_lease_id=NULL,refresh_lease_expires_at=NULL,version=version+1 WHERE token_digest=$1
      AND idle_expires_at>clock_timestamp() AND absolute_expires_at>clock_timestamp()
      AND refresh_lease_expires_at>clock_timestamp() RETURNING token_digest`,
      [claim.digest, sealed.envelope, sealed.keyVersion],
    );
    if (!completed.rows.length) throw unauthenticated();
  });
}

/** Provider call is deliberately between two separate connection leases/transactions.
 * Failure/timeout is ambiguous, so revoke locally; no retry, fallback or global signout.
 */
export async function refreshDurableSession(
  withConnection: SessionConnectionRunner,
  token: string,
  keyring: SessionKeyring,
  refresh: (credentials: Credentials) => Promise<Credentials>,
) {
  const claim = await withConnection((client) => claimSessionRefresh(client, token, keyring));
  try {
    const updated = await refresh({
      accessToken: claim.credentials.accessToken,
      refreshToken: claim.credentials.refreshToken,
      expiresAt: claim.credentials.expiresAt,
    });
    await withConnection((client) => completeSessionRefresh(client, claim, updated, keyring));
  } catch {
    try {
      await withConnection((client) => revokeDurableSession(client, token));
    } catch {
      /* Store unavailable: protected paths still fail closed. */
    }
    throw unavailable();
  }
}

export async function reserveLoginAttempts(
  client: TransactionClient,
  input: {
    trustedClient: string;
    account: string;
    keys: ReadonlyArray<{ version: string; key: Uint8Array }>;
  },
) {
  if (
    !input.trustedClient ||
    input.trustedClient.length > 256 ||
    !input.account.trim() ||
    input.account.length > 254 ||
    input.keys.length < 1 ||
    input.keys.length > 4 ||
    new Set(input.keys.map((key) => key.version)).size !== input.keys.length ||
    input.keys.some(
      (key) => key.key.byteLength !== 32 || !/^[A-Za-z0-9_-]{1,80}$/.test(key.version),
    )
  )
    throw unavailable();
  const keys = [...input.keys].sort((a, b) =>
    a.version < b.version ? -1 : a.version > b.version ? 1 : 0,
  );
  await transaction(client, async () => {
    // Stable order prevents crossed key/account/client reservation deadlocks.
    for (const { version, key } of keys) {
      for (const [kind, value] of [
        ['account', input.account.trim().toLowerCase()],
        ['trusted_client', input.trustedClient],
      ]) {
        const digest = createHmac('sha256', key)
          .update(JSON.stringify(['login-limit-v1', kind, value]))
          .digest();
        await client.query(
          `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
          INSERT INTO v2.auth_rate_counters
          (key_kind,key_digest,key_version,window_started_at,window_expires_at,attempts)
          SELECT $1,$2,$3,stamp.at,stamp.at+interval '15 minutes',0 FROM stamp
          ON CONFLICT (key_kind,key_digest,key_version) DO NOTHING`,
          [kind, digest, version],
        );
        await client.query(
          `SELECT key_digest FROM v2.auth_rate_counters
          WHERE key_kind=$1 AND key_digest=$2 AND key_version=$3 FOR UPDATE`,
          [kind, digest, version],
        );
        // Capture wall time only after any competing reservation has committed.
        const result = await client.query(
          `WITH stamp AS MATERIALIZED (SELECT clock_timestamp() AS at)
          UPDATE v2.auth_rate_counters c SET
            attempts=CASE WHEN c.window_expires_at<=stamp.at THEN 1 ELSE c.attempts+1 END,
            window_started_at=CASE WHEN c.window_expires_at<=stamp.at THEN stamp.at ELSE c.window_started_at END,
            window_expires_at=CASE WHEN c.window_expires_at<=stamp.at THEN stamp.at+interval '15 minutes' ELSE c.window_expires_at END,
            version=c.version+1 FROM stamp
          WHERE c.key_kind=$1 AND c.key_digest=$2 AND c.key_version=$3
            AND (c.window_expires_at<=stamp.at OR c.attempts<10)
            AND (c.blocked_until IS NULL OR c.blocked_until<=stamp.at)
          RETURNING c.attempts`,
          [kind, digest, version],
        );
        if (!result.rows.length)
          throw new AppError('RATE_LIMITED', 429, 'Quá nhiều lần đăng nhập. Vui lòng thử lại sau.');
      }
    }
  });
}
