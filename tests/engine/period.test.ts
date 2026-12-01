/** Period summaries (Task 7): November figures from the canvas Reports screen. */
import { describe, expect, it } from 'vitest';

import { loadGrid } from '@/engine/load';
import { freeDays, periodSummary } from '@/engine/period';
import type { EngineInput, Person } from '@/engine/types';

import { nov2026 } from '../fixtures/nov-2026';

const withPerson = (id: string, patch: Partial<Person>): EngineInput => ({
  ...nov2026,
  people: nov2026.people.map((p) => (p.id === id ? { ...p, ...patch } : p)),
});

const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };

const sum = (values: number[]) => values.reduce((a, v) => a + v, 0);

describe('periodSummary (canvas Reports, November 2026)', () => {
  const { team, people } = periodSummary(nov2026, NOVEMBER);

  it('matches the canvas team tiles', () => {
    expect(team.working).toBe(120);
    expect(team.leave).toBe(16);
    expect(team.available).toBe(104);
    expect(team.load).toBe(63);
    expect(Math.round(team.utilisation * 100)).toBe(61);
    expect(team.overloadDays).toBe(2);
    expect(team.people).toBe(6);
  });

  it('team figures are the sum of the people rows', () => {
    expect(people).toHaveLength(6);
    expect(team.load).toBeCloseTo(sum(people.map((p) => p.load)), 5);
    expect(team.free).toBeCloseTo(sum(people.map((p) => p.free)), 5);
    expect(team.working).toBeCloseTo(sum(people.map((p) => p.working)), 5);
    expect(team.utilisation).toBeCloseTo(team.load / team.available, 10);
  });

  it('working − leave = available for every full-capacity row', () => {
    for (const p of people) expect(p.working - p.leave).toBeCloseTo(p.available, 5);
  });

  it('free is summed per day, so an overloaded day does not eat into other days', () => {
    const aditiya = people.find((p) => p.personId === 'aditiya');
    expect(aditiya?.overloadDays).toBe(2);
    // Aditiya: load − available is +2 over 12–13 Nov, but free never goes below 0 per day.
    expect(aditiya && aditiya.free).toBeGreaterThan(aditiya ? aditiya.available - aditiya.load : 0);
  });

  it('gives the week of 10–13 Nov', () => {
    expect(periodSummary(nov2026, { from: '2026-11-10', to: '2026-11-13' }).team.available).toBe(17);
  });

  it('reuses a grid that covers the range and builds one that does not', () => {
    const wide = loadGrid(nov2026, '2026-11-01', '2026-11-30');
    expect(periodSummary(nov2026, { from: '2026-11-10', to: '2026-11-13' }, wide).team.available).toBe(17);
    const noYasir = loadGrid(
      { ...nov2026, people: nov2026.people.filter((p) => p.id !== 'yasir') },
      '2026-11-01',
      '2026-11-30',
    );
    expect(periodSummary(nov2026, { from: '2026-11-10', to: '2026-11-13' }, noYasir).team.people).toBe(6);
    expect(periodSummary(nov2026, { from: '2026-11-10', to: '2026-11-13' }, noYasir).team.available).toBe(17);
    const narrow = loadGrid(nov2026, '2026-11-10', '2026-11-10');
    expect(periodSummary(nov2026, { from: '2026-11-10', to: '2026-11-13' }, narrow).team.available).toBe(17);
  });
});

describe('periodSummary edges', () => {
  it('leaves inactive people out', () => {
    const { team, people } = periodSummary(withPerson('yasir', { active: false }), NOVEMBER);
    expect(team.people).toBe(5);
    expect(people.map((p) => p.personId)).not.toContain('yasir');
    expect(team.working).toBe(100);
  });

  it('utilisation is 0 when nothing is available', () => {
    const { team, people } = periodSummary(nov2026, { from: '2026-11-07', to: '2026-11-08' }); // a weekend
    expect(team.available).toBe(0);
    expect(team.utilisation).toBe(0);
    expect(people.every((p) => p.utilisation === 0)).toBe(true);
  });

  it('utilisation is 0 for a team with no active people', () => {
    const input: EngineInput = { ...nov2026, people: [] };
    const { team } = periodSummary(input, NOVEMBER);
    expect(team).toMatchObject({ people: 0, working: 0, available: 0, utilisation: 0 });
  });

  it('part-time: leave is capped at what the person would have worked, so working − leave = available', () => {
    // Vishok at 50%: 20 working days → 10 working; 2 full days of leave each remove 0.5 → leave 1.
    const { people } = periodSummary(withPerson('vishok', { capacityPct: 50 }), NOVEMBER);
    const vishok = people.find((p) => p.personId === 'vishok');
    expect(vishok?.working).toBe(10);
    expect(vishok?.leave).toBe(1);
    expect(vishok?.available).toBe(9);
  });
});

describe('freeDays', () => {
  it('is Sanskar free 10–23 Nov = 9', () => {
    expect(freeDays(nov2026, 'sanskar', { from: '2026-11-10', to: '2026-11-23' })).toBe(9);
  });

  it('is 0 for an unknown or inactive person', () => {
    expect(freeDays(nov2026, 'nobody', { from: '2026-11-10', to: '2026-11-23' })).toBe(0);
    expect(
      freeDays(withPerson('sanskar', { active: false }), 'sanskar', { from: '2026-11-10', to: '2026-11-23' }),
    ).toBe(0);
  });
});
