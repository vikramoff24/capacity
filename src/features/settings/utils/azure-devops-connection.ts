import { eq } from 'drizzle-orm';

import { teams } from '@/db/schema';
import type { Scoped } from '@/db/scoped';
import { env } from '@/env';
import { AdoError, createAzureDevOpsClient } from '@/integrations/azure-devops/client';
import type { AdoConnectionConfig } from '@/integrations/azure-devops/types';
import { type ActionFailure, actionFailure, actionOk, type ActionResult } from '@/lib/action-result';
import { logger } from '@/lib/logger';

import { ADO_ERROR_MESSAGES, SETTINGS_MESSAGES } from '../constants/azure-devops';

export interface ConnectionTestResult {
  displayName: string;
  taskCount: number;
}

export const settingsFailure = (code: keyof typeof SETTINGS_MESSAGES): ActionFailure =>
  actionFailure(code, SETTINGS_MESSAGES[code]);

/** Turns anything a connection call threw into a failure result; unexpected errors are logged without detail. */
export function toFailure(error: unknown, orgId: string): ActionFailure {
  if (error instanceof AdoError) {
    logger.warn('Azure DevOps connection check failed', { orgId, code: error.code, status: error.status });
    return actionFailure(error.code, ADO_ERROR_MESSAGES[error.code]);
  }
  // Only the error's name: driver messages can quote row values.
  const name = error instanceof Error ? error.name : typeof error;
  logger.error('Azure DevOps settings action failed', { orgId, error: name });
  return settingsFailure('UNEXPECTED');
}

/**
 * Proves the token works for this organisation, project and area path: who it belongs to and how many Tasks
 * the area path has. Saves nothing.
 */
export async function runConnectionTest(
  config: AdoConnectionConfig & { areaPath: string },
  orgId: string,
): Promise<ActionResult<ConnectionTestResult>> {
  try {
    const client = createAzureDevOpsClient(config);
    const identity = await client.connectionData();
    const ids = await client.queryTaskIds({ areaPath: config.areaPath, changedSince: null });
    return actionOk({ displayName: identity.displayName, taskCount: ids.length });
  } catch (error) {
    return toFailure(error, orgId);
  }
}

const DATE_PARTS = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;

/** Today (`YYYY-MM-DD`) in the team's timezone; `APP_TODAY` overrides the clock. Task 10's `getToday` replaces this. */
export function teamToday(timezone: string, now = new Date()): string {
  return env.APP_TODAY ?? new Intl.DateTimeFormat('en-CA', { ...DATE_PARTS, timeZone: timezone }).format(now);
}

/** The team (within the scope's organisation), or `undefined` when it isn't one of the organisation's. */
export async function findTeam(org: Scoped, teamId: string) {
  const [team] = await org.select(teams, eq(teams.id, teamId));
  return team;
}
