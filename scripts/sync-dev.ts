/**
 * `pnpm sync:dev`: the local stand-in for the deployed scheduler. Calls the Azure DevOps sync route of the dev
 * server (`SYNC_APP_URL`, default `http://localhost:3000`) now and then every `SYNC_INTERVAL_MINUTES`, with
 * `CRON_SECRET` (read from `.env.local` when present; with `NEXT_PUBLIC_APP_MODE=mock`, the mock secret).
 * Start `pnpm dev` (or `pnpm dev:mock`) first; stop with Ctrl+C.
 */
import { existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { SYNC_INTERVAL_MINUTES } from '../src/integrations/azure-devops/constants';
import { logger } from '../src/lib/logger';
import { isMockMode, MOCK_CRON_SECRET } from '../src/mocks/mode';

const ENV_FILE = '.env.local';
const MS_PER_MINUTE = 60_000;
export const DEFAULT_APP_URL = 'http://localhost:3000';
export const SYNC_ROUTE = '/api/cron/azure-devops-sync';

export interface SyncCall {
  appUrl: string;
  secret: string;
  fetch?: typeof fetch;
}

/** One call of the sync route: its HTTP status and JSON body (the counts, or `{ error }`). */
export async function callSyncRoute({ appUrl, secret, fetch = globalThis.fetch }: SyncCall) {
  const url = `${appUrl.replace(/\/+$/, '')}${SYNC_ROUTE}`;
  const response = await fetch(url, { headers: { authorization: `Bearer ${secret}` } });
  const body: unknown = await response.json().catch(() => null);
  return { status: response.status, body };
}

/** Calls the route and logs the outcome; never throws, so the loop keeps going while the server restarts. */
export async function tick(call: SyncCall): Promise<void> {
  try {
    const { status, body } = await callSyncRoute(call);
    logger.info('sync_dev.called', { status, body });
  } catch (error) {
    logger.warn('sync_dev.unreachable', { appUrl: call.appUrl, error });
  }
}

function main(): void {
  if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
  const secret = process.env.CRON_SECRET ?? (isMockMode() ? MOCK_CRON_SECRET : undefined);
  if (!secret) {
    logger.error('sync_dev.no_secret', { hint: `Set CRON_SECRET in ${ENV_FILE}.` });
    process.exit(1);
  }
  const call = { appUrl: process.env.SYNC_APP_URL ?? DEFAULT_APP_URL, secret };
  void tick(call);
  setInterval(() => void tick(call), SYNC_INTERVAL_MINUTES * MS_PER_MINUTE);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
