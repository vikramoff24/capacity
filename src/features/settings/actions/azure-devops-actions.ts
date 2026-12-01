'use server';

import { integrationConnections } from '@/db/schema';
import { scoped } from '@/db/scoped';
import {
  type AzureDevOpsConnectionView,
  findConnection,
  toConnectionView,
  upsertConnection,
} from '@/integrations/azure-devops/connection-store';
import { encryptToken, tokenLast4 } from '@/integrations/crypto';
import { actionOk, type ActionResult } from '@/lib/action-result';
import { requireOrg } from '@/server/auth';

import {
  type DisconnectInput,
  disconnectSchema,
  type ReplaceTokenInput,
  replaceTokenSchema,
  type SaveConnectionInput,
  saveConnectionSchema,
  type TestConnectionInput,
  testConnectionSchema,
} from '../schema/connection-schema';
import {
  type ConnectionTestResult,
  findTeam,
  runConnectionTest,
  settingsFailure,
  teamToday,
  toFailure,
} from '../utils/azure-devops-connection';

/**
 * Settings actions for the team's Azure DevOps connection. Each one: `requireOrg()` → zod → `scoped(orgId)`,
 * and returns `{ ok, data } | { ok, code, message }`; nothing throws to the client. The plain token is
 * encrypted here before it is stored and is never logged, returned or stored as is.
 */

/** The stored form of a token: ciphertext, iv, tag and the last 4 characters. */
const storedToken = (token: string) => {
  const encrypted = encryptToken(token);
  return {
    tokenCiphertext: encrypted.ciphertext,
    tokenIv: encrypted.iv,
    tokenTag: encrypted.tag,
    tokenLast4: tokenLast4(token),
  };
};

/** Checks the connection with Azure DevOps without saving anything. */
export async function testAzureDevOpsConnection(
  input: TestConnectionInput,
): Promise<ActionResult<ConnectionTestResult>> {
  const { orgId } = await requireOrg();
  const parsed = testConnectionSchema.safeParse(input);
  if (!parsed.success) return settingsFailure('INVALID_INPUT');
  return runConnectionTest(parsed.data, orgId);
}

/** Tests the connection in the same request and, only if it passes, saves it with the token encrypted. */
export async function saveAzureDevOpsConnection(
  input: SaveConnectionInput,
): Promise<ActionResult<AzureDevOpsConnectionView>> {
  const { orgId } = await requireOrg();
  const parsed = saveConnectionSchema.safeParse(input);
  if (!parsed.success) return settingsFailure('INVALID_INPUT');
  const { token, ...settings } = parsed.data;
  try {
    const org = scoped(orgId);
    const team = await findTeam(org, settings.teamId);
    if (!team) return settingsFailure('TEAM_NOT_FOUND');
    const today = teamToday(team.timezone);
    if (settings.tokenExpiresOn < today) return settingsFailure('TOKEN_EXPIRED');
    const test = await runConnectionTest({ ...settings, token }, orgId);
    if (!test.ok) return test;
    const row = await upsertConnection(org, {
      ...settings,
      ...storedToken(token),
      provider: 'azure_devops',
      status: 'connected',
      lastErrorCode: null,
    });
    return actionOk(toConnectionView(row, today));
  } catch (error) {
    return toFailure(error, orgId);
  }
}

/** Tests a new token against the saved connection and, only if it passes, replaces the stored one. */
export async function replaceAzureDevOpsToken(
  input: ReplaceTokenInput,
): Promise<ActionResult<AzureDevOpsConnectionView>> {
  const { orgId } = await requireOrg();
  const parsed = replaceTokenSchema.safeParse(input);
  if (!parsed.success) return settingsFailure('INVALID_INPUT');
  const { teamId, token, tokenExpiresOn } = parsed.data;
  try {
    const org = scoped(orgId);
    const [team, connection] = await Promise.all([findTeam(org, teamId), findConnection(org, teamId)]);
    if (!team || !connection) return settingsFailure('NOT_FOUND');
    const today = teamToday(team.timezone);
    if (tokenExpiresOn < today) return settingsFailure('TOKEN_EXPIRED');
    const test = await runConnectionTest({ ...connection, token }, orgId);
    if (!test.ok) return test;
    const [row] = await org.update(integrationConnections, connection.id, {
      ...storedToken(token),
      tokenExpiresOn,
      status: 'connected',
      lastErrorCode: null,
    });
    return row ? actionOk(toConnectionView(row, today)) : settingsFailure('NOT_FOUND');
  } catch (error) {
    return toFailure(error, orgId);
  }
}

/** Deletes the team's connection, its stored token and its sync history. Synced work items stay. */
export async function disconnectAzureDevOps(input: DisconnectInput): Promise<ActionResult<null>> {
  const { orgId } = await requireOrg();
  const parsed = disconnectSchema.safeParse(input);
  if (!parsed.success) return settingsFailure('INVALID_INPUT');
  try {
    const org = scoped(orgId);
    const connection = await findConnection(org, parsed.data.teamId);
    if (!connection) return settingsFailure('NOT_FOUND');
    await org.remove(integrationConnections, connection.id);
    return actionOk(null);
  } catch (error) {
    return toFailure(error, orgId);
  }
}
