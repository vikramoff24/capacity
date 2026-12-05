/** Unit tests for `runResult` wording & count formatting in Settings Recent syncs (#13). */
import { describe, expect, it } from 'vitest';

import { type SyncRunView } from '@/features/settings';

import { SETTINGS_COPY } from '../../../src/features/settings/constants/settings-copy';
import { runResult } from '../../../src/features/settings/utils/settings-display';

const run = (patch: Partial<SyncRunView> = {}): SyncRunView => ({
  id: 'run-1',
  startedAt: '2026-11-10T09:00:00.000Z',
  finishedAt: '2026-11-10T09:00:02.000Z',
  trigger: 'schedule',
  outcome: 'ok',
  created: 0,
  updated: 0,
  markedMissing: 0,
  errorCode: null,
  ...patch,
});

describe('runResult', () => {
  it('distinguishes created, updated, both created and updated, no changes, running, partial, and failed', () => {
    expect(runResult(run({ finishedAt: null }))).toBe('Running…');
    expect(runResult(run({ outcome: 'failed', errorCode: null }))).toBe('Failed');
    expect(runResult(run({ outcome: 'failed', errorCode: 'RATE_LIMITED' }))).toBe('Failed · rate limited');
    expect(runResult(run({ created: 0, updated: 0 }))).toBe('No changes');
    expect(runResult(run({ created: 1, updated: 0 }))).toBe('1 task created');
    expect(runResult(run({ created: 2, updated: 0 }))).toBe('2 tasks created');
    expect(runResult(run({ created: 0, updated: 1 }))).toBe('1 task updated');
    expect(runResult(run({ created: 0, updated: 3 }))).toBe('3 tasks updated');
    expect(runResult(run({ created: 2, updated: 3 }))).toBe('5 tasks synced (2 created, 3 updated)');
    expect(runResult(run({ created: 2, updated: 0, markedMissing: 1 }))).toBe('2 tasks created · 1 missing');
    expect(runResult(run({ outcome: 'partial', created: 1, updated: 2 }))).toBe(
      '3 tasks synced (1 created, 2 updated) · some skipped',
    );
  });

  it('formats syncResult toast summary for created, updated, both, and no changes', () => {
    expect(SETTINGS_COPY.ado.syncResult(0, 0)).toBe('Synced · no changes');
    expect(SETTINGS_COPY.ado.syncResult(2, 0)).toBe('Synced · 2 tasks created');
    expect(SETTINGS_COPY.ado.syncResult(0, 3)).toBe('Synced · 3 tasks updated');
    expect(SETTINGS_COPY.ado.syncResult(1, 2)).toBe('Synced · 1 created, 2 updated');
  });
});
