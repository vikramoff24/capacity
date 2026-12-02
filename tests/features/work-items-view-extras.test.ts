/** Task 16 additions to the Work items view: the date nudge, the daily load and the sync line. */
import { describe, expect, it } from 'vitest';

import { buildWorkItemsView, nudgeWindow, shiftWorkingDay, workItemsViewSchema } from '@/features/work-items';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const data = teamDataFromInput(nov2026, TEAM);
const asAdo = (ids: string[]) => ({
  ...data,
  workItems: new Map(
    [...data.workItems].map(([id, m]) => [
      id,
      ids.includes(id) ? { ...m, source: 'azure_devops' as const } : m,
    ]),
  ),
});

describe('shiftWorkingDay', () => {
  it('skips weekends and holidays (9 Nov is Deepavali)', () => {
    expect(shiftWorkingDay(nov2026.calendar, '2026-11-13', 1)).toBe('2026-11-16');
    expect(shiftWorkingDay(nov2026.calendar, '2026-11-10', -1)).toBe('2026-11-06');
    expect(shiftWorkingDay(nov2026.calendar, '2026-11-11', -1)).toBe('2026-11-10');
  });

  it('falls back to the next calendar day when the team has no working days', () => {
    const none = { ...nov2026.calendar, workingWeekdays: [] };
    expect(shiftWorkingDay(none, '2026-11-13', 1)).toBe('2026-11-14');
  });
});

describe('nudgeWindow', () => {
  it('moves both ends by one working day', () => {
    expect(nudgeWindow(nov2026.calendar, { start: '2026-11-12', end: '2026-11-13' })).toEqual({
      earlier: { start: '2026-11-11', end: '2026-11-12' },
      later: { start: '2026-11-13', end: '2026-11-16' },
    });
  });
});

describe('buildWorkItemsView extras', () => {
  it('offers the nudge on manual items only, never on Azure DevOps or undated ones', () => {
    const view = buildWorkItemsView(asAdo(['98324']), 'scheduled');
    expect(workItemsViewSchema.parse(view)).toEqual(view);
    expect(view.items.find((i) => i.id === '98324')?.nudge).toBeNull();
    expect(view.items.find((i) => i.id === '97810')?.nudge).toEqual({
      earlier: { start: '2026-11-04', end: '2026-11-17' },
      later: { start: '2026-11-06', end: '2026-11-19' },
    });
    const backlog = buildWorkItemsView(data, 'backlog');
    expect(backlog.items.every((i) => i.nudge === null)).toBe(true);
  });

  it('gives each scheduled item its average daily load and backlog items none', () => {
    const view = buildWorkItemsView(data, 'scheduled');
    const load = (id: string) => view.items.find((i) => i.id === id)?.dailyLoadPct;
    expect(load('98324')).toBe(100);
    const pinned = teamDataFromInput(
      {
        ...nov2026,
        allocations: nov2026.allocations.map((a) => (a.workItemId === '98324' ? { ...a, pinnedPct: 50 } : a)),
      },
      TEAM,
    );
    expect(buildWorkItemsView(pinned, 'scheduled').items.find((i) => i.id === '98324')?.dailyLoadPct).toBe(
      50,
    );
    expect(buildWorkItemsView(data, 'backlog').items.every((i) => i.dailyLoadPct === null)).toBe(true);
  });

  it('carries the minutes since the last sync (null when never synced)', () => {
    expect(buildWorkItemsView(data, 'scheduled').syncedMinutesAgo).toBeNull();
    expect(buildWorkItemsView(data, 'scheduled', { syncedMinutesAgo: 2 }).syncedMinutesAgo).toBe(2);
  });
});
