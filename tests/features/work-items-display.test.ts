/** Task 16: Work items screen helpers over the November fixture. */
import { describe, expect, it } from 'vitest';

import {
  assigneeNames,
  buildWorkItemsView,
  datesText,
  emptyAsNull,
  filterByDateRange,
  filterItems,
  findItem,
  healthFilterCounts,
  remainingText,
  sourceLabel,
  stateText,
  syncedText,
  workItemChanges,
  workItemFormDefaults,
} from '@/features/work-items';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const scheduled = buildWorkItemsView(teamDataFromInput(nov2026, TEAM), 'scheduled').items;
const backlog = buildWorkItemsView(teamDataFromInput(nov2026, TEAM), 'backlog').items;
const item = (id: string) => {
  const found = findItem([...scheduled, ...backlog], id);
  if (!found) throw new Error(id);
  return found;
};

describe('health filters', () => {
  it('counts the canvas chips: 3 overdue, 2 overloaded (97810, 98324)', () => {
    const counts = healthFilterCounts(scheduled);
    expect(counts).toMatchObject({ all: 11, overdue: 3, overloaded: 2 });
    expect(counts['at-risk'] + counts['on-track'] + counts.overdue + counts.overloaded).toBe(11);
    expect(filterItems(scheduled, 'overloaded').map((r) => r.id)).toEqual(['97810', '98324']);
    expect(filterItems(scheduled, 'all')).toHaveLength(11);
  });

  it('filters scheduled items by overlapping Start and End date range', () => {
    // Only items overlapping 2026-11-16..2026-11-20 should appear.
    const inWindow = filterByDateRange(scheduled, { from: '2026-11-16', to: '2026-11-20' }).map((r) => r.id);
    expect(inWindow).toEqual(['87628', '97810', '82174', '83869', '101010']);
    expect(
      filterItems(scheduled, 'overloaded', { from: '2026-11-16', to: '2026-11-20' }).map((r) => r.id),
    ).toEqual(['97810']);
    expect(filterByDateRange(scheduled, { from: '2026-11-20', to: '2026-11-16' })).toEqual([]);
  });
});

describe('row text', () => {
  it('names the source, assignees, dates, state and remaining work', () => {
    const ado = { ...item('98324'), source: 'azure_devops' as const };
    expect(sourceLabel(ado)).toBe('Azure DevOps · Task 98324');
    expect(sourceLabel(item('98324'))).toBe('Manual item');
    expect(sourceLabel({ ...ado, source: 'excel' })).toBe('Excel import');
    expect(assigneeNames(item('98324'))).toBe('Aditiya');
    expect(assigneeNames(item('97407'))).toBe('Unassigned');
    expect(datesText(item('98324'), 2026)).toBe('12–13 Nov');
    expect(datesText(item('97407'), 2026)).toBe('No dates');
    expect(stateText({ ...ado, rawState: 'Active' })).toBe('Active');
    expect(stateText({ ...ado, rawState: '', stateCategory: 'not_started' })).toBe('Not started');
    expect(remainingText({ ...ado, remainingDays: 2, estimateDays: 5 })).toBe('2 days');
    expect(remainingText({ ...ado, remainingDays: null, estimateDays: null })).toBe('Not estimated');
  });

  it('finds an item by its handle or id, and nothing for null', () => {
    expect(findItem(scheduled, '98324')?.title).toMatch(/travel certificate/i);
    expect(findItem(scheduled, null)).toBeUndefined();
  });

  it('says how long ago the sync was', () => {
    expect(syncedText(null)).toBe('not synced yet');
    expect(syncedText(0)).toBe('synced just now');
    expect(syncedText(7)).toBe('synced 7 min ago');
  });
});

describe('workItemChanges', () => {
  it('sends nothing when nothing changed, and never dates for Azure DevOps items', () => {
    const row = item('98324');
    expect(workItemChanges(row, workItemFormDefaults(row))).toEqual({ item: null, allocations: [] });
    const ado = { ...row, isReadOnly: true };
    const values = { ...workItemFormDefaults(ado), start: '2026-11-16', end: '2026-11-17', notes: 'x' };
    expect(workItemChanges(ado, values).item).toEqual({ id: '98324', notes: 'x' });
    expect(workItemChanges(row, values).item).toEqual({
      id: '98324',
      start: '2026-11-16',
      end: '2026-11-17',
      notes: 'x',
    });
    expect(emptyAsNull('')).toBeNull();
    expect(emptyAsNull('2.5')).toBe(2.5);
  });
});
