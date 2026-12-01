import { describe, expect, it } from 'vitest';

import { runWiql } from '@/mocks/azure-devops/handlers';
import { ADO_MOCK_AREA_PATH, adoDate, createAzureDevOpsStore } from '@/mocks/azure-devops/state';

describe('simulated Azure DevOps store', () => {
  it('stores team-timezone dates as Azure DevOps does (IST midnight in UTC)', () => {
    expect(adoDate('2026-11-12')).toBe('2026-11-11T18:30:00Z');
    const store = createAzureDevOpsStore();
    expect(store.get(98324)?.fields['Microsoft.VSTS.Scheduling.StartDate']).toBe('2026-11-11T18:30:00Z');
  });

  it('holds the 11 November Tasks plus 2 backlog items that are not Tasks', () => {
    const store = createAzureDevOpsStore();
    expect(store.list()).toHaveLength(13);
    expect(
      runWiql(
        store.list(),
        `[System.WorkItemType] = 'Task' AND [System.AreaPath] UNDER 'vidal international'`,
      ),
    ).toHaveLength(11);
  });

  it('edits a ticket: merges fields, clears null ones, bumps rev and ChangedDate', () => {
    const store = createAzureDevOpsStore();
    const now = new Date('2026-11-10T09:00:00Z');
    const updated = store.update(
      98324,
      { 'Microsoft.VSTS.Scheduling.StartDate': adoDate('2026-11-16'), 'System.AssignedTo': null },
      now,
    );
    expect(updated).toMatchObject({ rev: 2, fields: { 'System.ChangedDate': now.toISOString() } });
    expect(updated?.fields).not.toHaveProperty('System.AssignedTo');
    expect(store.update(1, {})).toBeUndefined();
  });

  it('never leaks edits through returned copies, and reset restores November', () => {
    const store = createAzureDevOpsStore();
    store.get(98324)!.fields['System.Title'] = 'mutated';
    expect(store.get(98324)?.fields['System.Title']).toBe('New travel certificate in MVHI receipt');
    store.update(98324, { 'System.AreaPath': 'Vidal International\\Elsewhere' });
    expect(runWiql(store.list(), `[System.AreaPath] UNDER '${ADO_MOCK_AREA_PATH}'`)).not.toContain(98324);
    store.reset();
    expect(store.get(98324)?.rev).toBe(1);
  });
});
