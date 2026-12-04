import { eq } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { findFirstTeam } from '@/db/load-input';
import { people, teams } from '@/db/schema';
import { type Scoped, scoped } from '@/db/scoped';
import { AdoError, createAzureDevOpsClient } from '@/integrations/azure-devops/client';
import { assigneeEmails } from '@/integrations/azure-devops/map-work-item';
import type { AdoConnectionConfig } from '@/integrations/azure-devops/types';
import { type ActionFailure, actionFailure, actionOk, type ActionResult } from '@/lib/action-result';
import { logger } from '@/lib/logger';
import { getToday } from '@/lib/today';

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

async function teamAssignees(orgId: string, teamId?: string): Promise<string[]> {
  const db = getDb();
  const org = scoped(orgId, db);
  const team = teamId ? await findTeam(org, teamId) : await findFirstTeam(db, orgId);
  if (!team) return [];
  const members = await org.select(people, eq(people.teamId, team.id));
  return assigneeEmails(members);
}

/**
 * Proves the token works for this organisation, project and date fields: who it belongs to and how many
 * dated Tasks match the team's Azure DevOps emails. Saves nothing.
 */
export async function runConnectionTest(
  config: AdoConnectionConfig & { teamId?: string; startField: string; endField: string },
  orgId: string,
): Promise<ActionResult<ConnectionTestResult>> {
  try {
    const client = createAzureDevOpsClient(config);
    const identity = await client.connectionData();
    await client.checkProject();
    const assignees = await teamAssignees(orgId, config.teamId);
    const ids =
      assignees.length === 0
        ? []
        : await client.queryTaskIds({
            assignees,
            startField: config.startField,
            endField: config.endField,
            changedSince: null,
          });
    return actionOk({ displayName: identity.displayName, taskCount: ids.length });
  } catch (error) {
    return toFailure(error, orgId);
  }
}

/** Today (`YYYY-MM-DD`) in the team's timezone; `APP_TODAY` (and mock mode) override the clock. */
export function teamToday(timezone: string, now = new Date()): string {
  return getToday(timezone, { now });
}

/** The team (within the scope's organisation), or `undefined` when it isn't one of the organisation's. */
export async function findTeam(org: Scoped, teamId: string) {
  const [team] = await org.select(teams, eq(teams.id, teamId));
  return team;
}
