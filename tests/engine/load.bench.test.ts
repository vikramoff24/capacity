import { describe, expect, it } from 'vitest';

import { eachDay } from '@/engine/calendar';
import { loadGrid } from '@/engine/load';
import type { Allocation, EngineInput, Leave, Person, WorkItem } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const PEOPLE = 50;
const ITEMS = 120;
const RUNS = 5;
/** Engineering standards: the engine grid for 50 people × 31 days in ≤ 50 ms. */
const BUDGET_MS = 50;
const FROM = '2026-12-01';
const TO = '2026-12-31';

/** Deterministic pseudo-random numbers (mulberry32), so every run builds the same input. */
function seeded(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generate(): EngineInput {
  const rand = seeded(42);
  const pick = <T>(xs: T[]): T => xs[Math.floor(rand() * xs.length)]!;
  const days = eachDay('2026-11-01', '2027-01-31');
  const people: Person[] = Array.from({ length: PEOPLE }, (_, i) => ({
    id: `p${i}`,
    name: `Person ${i}`,
    capacityPct: pick([50, 80, 100, 100, 100]),
    active: true,
  }));
  const leaves: Leave[] = people.flatMap((p, i) => {
    const from = pick(days);
    const to = eachDay(from, '2027-01-31')[Math.floor(rand() * 5)] ?? from;
    const status = pick(['approved', 'approved', 'pending'] as const);
    return [
      {
        id: `l${i}`,
        personId: p.id,
        from,
        to,
        halfFirst: rand() < 0.2,
        halfLast: false,
        type: 'Annual',
        status,
      },
    ];
  });
  const workItems: WorkItem[] = Array.from({ length: ITEMS }, (_, i) => {
    const start = pick(days);
    const end = eachDay(start, '2027-01-31')[Math.floor(rand() * 40)] ?? start;
    const effort = rand() < 0.5 ? Math.round(rand() * 20) / 2 : null;
    return {
      id: `w${i}`,
      title: `Item ${i}`,
      start,
      end,
      stateCategory: pick(['not_started', 'in_progress', 'in_progress', 'done'] as const),
      remainingDays: effort,
      estimateDays: null,
    };
  });
  const allocations: Allocation[] = workItems.flatMap((w, i) =>
    Array.from({ length: 1 + Math.floor(rand() * 2) }, (_, j) => ({
      id: `a${i}-${j}`,
      personId: pick(people).id,
      workItemId: w.id,
      pinnedPct: rand() < 0.1 ? 50 : null,
      start: null,
      end: null,
    })),
  );
  return { today: '2026-12-10', calendar: nov2026.calendar, people, leaves, workItems, allocations };
}

describe('loadGrid performance', () => {
  it(`computes 50 people × 120 items × 31 days in under ${BUDGET_MS} ms (median of ${RUNS})`, () => {
    const input = generate();
    loadGrid(input, FROM, TO); // warm-up
    const times = Array.from({ length: RUNS }, () => {
      const t0 = performance.now();
      loadGrid(input, FROM, TO);
      return performance.now() - t0;
    }).sort((a, b) => a - b);
    expect(times[Math.floor(RUNS / 2)]!).toBeLessThan(BUDGET_MS);
  });
});
