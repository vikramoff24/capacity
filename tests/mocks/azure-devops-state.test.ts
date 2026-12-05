import { describe, expect, it } from 'vitest';

import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { runWiql } from '@/mocks/azure-devops/handlers';
import { adoDate, createAzureDevOpsStore } from '@/mocks/azure-devops/state';

describe('simulated Azure DevOps store', () => {
  it('stores team-timezone dates as Azure DevOps does (IST midnight in UTC)', () => {
    expect(adoDate('2026-11-12')).toBe('2026-11-11T18:30:00Z');
    const store = createAzureDevOpsStore();
    expect(store.get(98324)?.fields[DEFAULT_START_FIELD]).toBe('2026-11-11T18:30:00Z');
    expect(store.get(98324)?.fields[DEFAULT_END_FIELD]).toBe('2026-11-12T18:30:00Z');
  });

  it('holds the 11 November Tasks plus 2 backlog items that are not Tasks', () => {
    const store = createAzureDevOpsStore();
    expect(store.list()).toHaveLength(13);
    expect(
      runWiql(
        store.list(),
        `[System.WorkItemType] = 'Task' AND [${DEFAULT_START_FIELD}] <> '' AND [${DEFAULT_END_FIELD}] <> ''`,
      ),
    ).toHaveLength(11);
  });

  it('edits a ticket: merges fields, clears null ones, bumps rev and ChangedDate', () => {
    const store = createAzureDevOpsStore();
    const now = new Date('2026-11-10T09:00:00Z');
    const updated = store.update(
      98324,
      { [DEFAULT_START_FIELD]: adoDate('2026-11-16'), 'System.AssignedTo': null },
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
    store.update(98324, { [DEFAULT_END_FIELD]: null });
    expect(runWiql(store.list(), `[${DEFAULT_END_FIELD}] <> ''`)).not.toContain(98324);
    store.reset();
    expect(store.get(98324)?.rev).toBe(1);
  });
});
