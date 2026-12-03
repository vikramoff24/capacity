/** Overview view builder (Task 10) over the November fixture: the canvas KPIs and panels. */
import { describe, expect, it } from 'vitest';

import { buildOverviewView, overviewViewSchema } from '@/features/overview';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const view = buildOverviewView(teamDataFromInput(nov2026, TEAM));

describe('buildOverviewView(nov2026)', () => {
  it('passes its schema', () => {
    expect(overviewViewSchema.parse(view)).toEqual(view);
  });

  it('has the canvas KPIs 6, 3, 1, 6', () => {
    expect(view.kpis).toEqual({ teamSize: 6, onLeaveToday: 3, overloadedThisWeek: 1, needAttention: 6 });
  });

  it('lists overdue 80021 first and Aditiya once as overloaded', () => {
    const first = view.needsAttention[0];
    expect(first).toMatchObject({ kind: 'overdue', workItemId: '80021' });
    const overloaded = view.needsAttention.filter((e) => e.kind === 'overloaded');
    expect(overloaded).toEqual([
      {
        kind: 'overloaded',
        personId: 'aditiya',
        name: 'Aditiya',
        days: ['2026-11-12', '2026-11-13'],
        peak: 2,
      },
    ]);
    const ids = view.needsAttention.flatMap((e) => ('workItemId' in e ? [e.workItemId] : []));
    expect(ids).not.toContain('98324');
  });

  it('shows team load 61% for November and the week 9–15 Nov', () => {
    expect(Math.round(view.teamLoad.utilisation * 100)).toBe(61);
    expect(view.teamLoad.people).toHaveLength(6);
    expect(view.teamLoad.figures).toMatchObject({
      working: 120,
      leave: 16,
      available: 104,
      load: 63,
      free: 43,
    });
    // Canvas: today to the week's last working day (Tue 10 – Fri 13 Nov); 9 Nov is a holiday, so the
    // figures equal the whole week's.
    expect(view.capacityThisWeek).toMatchObject({
      from: '2026-11-10',
      to: '2026-11-13',
      working: 24,
      leave: 7,
    });
    expect(Math.round(view.capacityThisWeek.utilisation * 100)).toBe(94);
    expect(view.week).toHaveLength(7);
    expect(view.week[0]).toMatchObject({ date: '2026-11-09', holiday: 'Deepavali', isWorkingDay: false });
    expect(view.week[1]).toMatchObject({ date: '2026-11-10', isToday: true, peopleOnLeave: 3 });
  });

  it('sorts free next two weeks most-free first and lists who is away this week', () => {
    const free = view.freeNextTwoWeeks.people.map((p) => p.free);
    expect(free).toEqual([...free].sort((a, b) => b - a));
    expect(view.freeNextTwoWeeks).toMatchObject({ from: '2026-11-10', to: '2026-11-23' });
    expect(view.awayThisWeek.map((a) => a.name).sort()).toEqual(['Sanskar', 'Shrey', 'Vishok']);
  });

  it('handles an empty team', () => {
    const empty = buildOverviewView(
      teamDataFromInput({ ...nov2026, people: [], leaves: [], workItems: [], allocations: [] }, TEAM),
    );
    expect(empty.kpis).toEqual({ teamSize: 0, onLeaveToday: 0, overloadedThisWeek: 0, needAttention: 0 });
    expect(overviewViewSchema.parse(empty).teamLoad.utilisation).toBe(0);
  });

  it('builds a requested week while keeping top-level KPIs and teamLoad anchored to today', () => {
    const nextWeek = buildOverviewView(teamDataFromInput(nov2026, TEAM), { week: '2026-11-18' });
    expect(overviewViewSchema.parse(nextWeek)).toEqual(nextWeek);
    expect(nextWeek.week.map((d) => d.date)).toEqual([
      '2026-11-16',
      '2026-11-17',
      '2026-11-18',
      '2026-11-19',
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
    ]);
    expect(nextWeek.capacityThisWeek).toMatchObject({ from: '2026-11-16', to: '2026-11-22' });
    expect(nextWeek.awayThisWeek.map((a) => a.name)).toEqual(['Shrey']);
    expect(nextWeek.kpis).toEqual(view.kpis);
    expect(nextWeek.teamLoad.month).toBe('2026-11');

    const prevWeek = buildOverviewView(teamDataFromInput(nov2026, TEAM), { week: '2026-11-02' });
    expect(prevWeek.week[0]?.date).toBe('2026-11-02');
    expect(prevWeek.capacityThisWeek).toMatchObject({ from: '2026-11-02', to: '2026-11-08' });
    expect(prevWeek.awayThisWeek.map((a) => a.name)).toEqual(['Vaibhav']);
  });
});
