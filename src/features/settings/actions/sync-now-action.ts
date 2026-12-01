'use server';

import { resolveTeam } from '@/db/load-input';
import { ADO_ERROR_CODES } from '@/integrations/azure-devops/constants';
import { runAzureDevOpsSync, type SyncRunResult } from '@/integrations/azure-devops/sync';
import { type ActionResult, AppError, MESSAGES } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import { ADO_ERROR_MESSAGES, SETTINGS_MESSAGES, SYNC_MESSAGES } from '../constants/azure-devops';
import { type SyncNowInput, syncNowSchema } from '../schema/connection-schema';
import type { SyncNowResult } from '../types/sync-now';

/** A run that synced (or found another run going) as the action's data; anything else as the error to show. */
function toSyncNowResult(result: SyncRunResult): SyncNowResult {
  switch (result.status) {
    case 'ok':
    case 'partial': {
      const { status, created, updated, markedMissing, problems } = result;
      return { status, created, updated, markedMissing, problems };
    }
    case 'skipped':
      if (result.reason === 'no_connection') throw new AppError('NOT_FOUND', SETTINGS_MESSAGES.NOT_FOUND);
      if (result.reason === 'stopped') throw new AppError('UNAUTHORIZED', SYNC_MESSAGES.stopped);
      return { status: 'running', created: 0, updated: 0, markedMissing: 0, problems: 0 };
    case 'failed': {
      const code = ADO_ERROR_CODES.find((c) => c === result.errorCode);
      throw code
        ? new AppError(code, ADO_ERROR_MESSAGES[code])
        : new AppError('UNEXPECTED', MESSAGES.unexpected);
    }
  }
}

/** "Sync now" in Settings: one manual sync of the team's Azure DevOps connection, right away. */
export async function syncNow(input: SyncNowInput): Promise<ActionResult<SyncNowResult>> {
  return runAction(syncNowSchema, input, async ({ db, orgId }, { teamId }) => {
    const team = await resolveTeam(db, orgId, teamId);
    const result = await runAzureDevOpsSync(
      db,
      { orgId, teamId: team.id },
      { trigger: 'manual', now: new Date() },
    );
    return toSyncNowResult(result);
  });
}
