import type { Database } from '@/db/client';
import { scoped } from '@/db/scoped';
import { ADO_MOCK_AREA_PATH, ADO_MOCK_ORGANIZATION_URL, ADO_MOCK_PROJECT } from '@/mocks/azure-devops/state';

import { encryptToken, tokenLast4 } from '../crypto';
import { type ConnectionRow, upsertConnection } from './connection-store';

/**
 * Mock mode's Azure DevOps connection (plan, Task 11): the seeded team is connected to the simulated Azure
 * DevOps (MSW, `src/mocks/azure-devops/`) with a fake token, encrypted with the fixed mock key, so polling sync
 * runs end to end without a real organisation or secret.
 */
export const MOCK_ADO_TOKEN = 'mock-azure-devops-token-not-a-secret';
/** A year after the mock "today" (10 Nov 2026), so the connection never shows as expiring. */
const MOCK_TOKEN_EXPIRES_ON = '2027-11-10';

export async function seedMockAdoConnection(
  db: Database,
  { orgId, teamId }: { orgId: string; teamId: string },
): Promise<ConnectionRow> {
  const encrypted = encryptToken(MOCK_ADO_TOKEN);
  return upsertConnection(scoped(orgId, db), {
    teamId,
    provider: 'azure_devops',
    organizationUrl: ADO_MOCK_ORGANIZATION_URL,
    project: ADO_MOCK_PROJECT,
    areaPath: ADO_MOCK_AREA_PATH,
    tokenCiphertext: encrypted.ciphertext,
    tokenIv: encrypted.iv,
    tokenTag: encrypted.tag,
    tokenLast4: tokenLast4(MOCK_ADO_TOKEN),
    tokenExpiresOn: MOCK_TOKEN_EXPIRES_ON,
    effortUnit: 'hours',
    status: 'connected',
  });
}
