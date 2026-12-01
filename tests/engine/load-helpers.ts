/** Shared builders for the load grid tests. */
import { type DayCell, loadGrid } from '@/engine/load';
import type { Allocation, EngineInput, WorkItem } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

export const withItem = (id: string, patch: Partial<WorkItem>): EngineInput => ({
  ...nov2026,
  workItems: nov2026.workItems.map((w) => (w.id === id ? { ...w, ...patch } : w)),
});

export const withAllocation = (workItemId: string, patch: Partial<Allocation>): EngineInput => ({
  ...nov2026,
  allocations: nov2026.allocations.map((a) => (a.workItemId === workItemId ? { ...a, ...patch } : a)),
});

export const cell = (input: EngineInput, personId: string, d: string) =>
  loadGrid(input, d, d).get(personId)!.get(d)!;

export const itemLoad = (c: DayCell, workItemId: string) =>
  c.items.find((i) => i.workItemId === workItemId)?.load;

export const item = (patch: Partial<WorkItem>): WorkItem => ({
  id: 'w',
  title: 'W',
  start: null,
  end: null,
  stateCategory: 'in_progress',
  remainingDays: null,
  estimateDays: null,
  ...patch,
});

export const allocation = (patch: Partial<Allocation> = {}): Allocation => ({
  id: 'a',
  personId: 'yasir',
  workItemId: 'w',
  pinnedPct: null,
  start: null,
  end: null,
  ...patch,
});

export const totalLoad = (grid: ReturnType<typeof loadGrid>, workItemId: string) =>
  [...grid.values()]
    .flatMap((row) => [...row.values()])
    .flatMap((c) => c.items)
    .filter((i) => i.workItemId === workItemId)
    .reduce((sum, i) => sum + i.load, 0);
