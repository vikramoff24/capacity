import { and, eq } from 'drizzle-orm';

import { type ConnectionStatus, integrationConnections } from '@/db/schema';
import type { Scoped, ScopedInsert } from '@/db/scoped';

import { connectionStatus } from './connection-status';

export type ConnectionRow = typeof integrationConnections.$inferSelect;
export type ConnectionValues = ScopedInsert<typeof integrationConnections>;

/** What Settings may see of a connection: never the token, its ciphertext, iv or tag. */
export interface AzureDevOpsConnectionView {
  id: string;
  teamId: string;
  organizationUrl: string;
  project: string;
  areaPath: string;
  tokenLast4: string;
  tokenExpiresOn: string;
  effortUnit: 'hours' | 'days';
  startField: string;
  endField: string;
  useIterationDates: boolean;
  status: ConnectionStatus;
  lastSuccessAt: string | null;
  lastErrorCode: string | null;
}

/** The team's Azure DevOps connection row within the scope's organisation, if any. */
export async function findConnection(scope: Scoped, teamId: string): Promise<ConnectionRow | undefined> {
  const [row] = await scope.select(
    integrationConnections,
    and(eq(integrationConnections.teamId, teamId), eq(integrationConnections.provider, 'azure_devops')),
  );
  return row;
}

/** The safe view of a row, with its status worked out for `today` (`YYYY-MM-DD`, team timezone). */
export function toConnectionView(row: ConnectionRow, today: string): AzureDevOpsConnectionView {
  return {
    id: row.id,
    teamId: row.teamId,
    organizationUrl: row.organizationUrl,
    project: row.project,
    areaPath: row.areaPath,
    tokenLast4: row.tokenLast4,
    tokenExpiresOn: row.tokenExpiresOn,
    effortUnit: row.effortUnit,
    startField: row.startField,
    endField: row.endField,
    useIterationDates: row.useIterationDates,
    status: connectionStatus(row, today),
    lastSuccessAt: row.lastSuccessAt?.toISOString() ?? null,
    lastErrorCode: row.lastErrorCode,
  };
}

/** Server loader for Settings: the team's connection as a safe view, or `null` when there is none. */
export async function loadAzureDevOpsConnection(
  scope: Scoped,
  params: { teamId: string; today: string },
): Promise<AzureDevOpsConnectionView | null> {
  const row = await findConnection(scope, params.teamId);
  return row ? toConnectionView(row, params.today) : null;
}

/** Inserts the team's connection, or updates it when the team already has one. */
export async function upsertConnection(scope: Scoped, values: ConnectionValues): Promise<ConnectionRow> {
  const existing = await findConnection(scope, values.teamId);
  const [row] = existing
    ? await scope.update(integrationConnections, existing.id, values)
    : await scope.insert(integrationConnections, [values]);
  if (!row) throw new Error('The Azure DevOps connection could not be saved');
  return row;
}
