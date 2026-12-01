import type { ConnectionStatus } from '@/db/schema';

import { ADO_STOPPING_ERRORS, TOKEN_EXPIRY_WARNING_DAYS } from './constants';

const MS_PER_DAY = 86_400_000;

/** What `connectionStatus` needs from an `integration_connections` row. */
export interface ConnectionStatusInput {
  status: ConnectionStatus;
  /** `YYYY-MM-DD`, the expiry date the lead entered (a PAT cannot read its own). */
  tokenExpiresOn: string;
  lastErrorCode: string | null;
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`); negative when `to` is earlier. */
const daysBetween = (from: string, to: string): number => (Date.parse(to) - Date.parse(from)) / MS_PER_DAY;

/**
 * The connection's status on `today` (team timezone): `stopped` once the sync has stopped it, after an
 * UNAUTHORIZED/FORBIDDEN sync, or after the expiry date; `expiring` within `TOKEN_EXPIRY_WARNING_DAYS` of the
 * expiry date (inclusive); otherwise `connected`.
 */
export function connectionStatus(conn: ConnectionStatusInput, today: string): ConnectionStatus {
  if (conn.status === 'stopped') return 'stopped';
  if (conn.lastErrorCode !== null && ADO_STOPPING_ERRORS.includes(conn.lastErrorCode)) return 'stopped';
  const daysLeft = daysBetween(today, conn.tokenExpiresOn);
  if (daysLeft < 0) return 'stopped';
  return daysLeft <= TOKEN_EXPIRY_WARNING_DAYS ? 'expiring' : 'connected';
}
