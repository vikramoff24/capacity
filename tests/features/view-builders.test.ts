/** Task 10 pure view builders over the November fixture (the numbers the canvas and later e2e expect). */
import { describe, expect, it } from 'vitest';

import { buildLeaveView, leaveViewSchema } from '@/features/leave';
import { buildPeopleView, peopleViewSchema } from '@/features/people';
import { buildReportsView, reportsViewSchema } from '@/features/reports';
import { buildSettingsView, settingsViewSchema } from '@/features/settings';
import { buildTimelineView, timelineViewSchema } from '@/features/timeline';
import { buildWorkItemsView, workItemsViewSchema } from '@/features/work-items';
import { teamDataFromInput } from '@/lib/team-data';
import { initials, personSlug } from '@/lib/team-insights';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const data = teamDataFromInput(nov2026, TEAM);
const empty = teamDataFromInput({ ...nov2026, people: [], leaves: [], workItems: [], allocations: [] }, TEAM);
const pct = (ratio: number) => Math.round(ratio * 100);

describe('buildTimelineView', () => {
  const view = buildTimelineView(data, { personId: 'aditiya', month: '2026-11' });

  it('passes its schema', () => {
    expect(timelineViewSchema.parse(view)).toEqual(view);
  });

  it('shows Aditiya at 200% on 12 and 13 Nov and the Deepavali holiday on 9 Nov', () => {
    const on = (d: string) => view.days.find((x) => x.date === d);
    expect(on('2026-11-12')).toMatchObject({ kind: 'assigned', pct: 200, overloaded: true });
    expect(on('2026-11-13')).toMatchObject({ pct: 200 });
    expect(on('2026-11-09')).toMatchObject({ kind: 'holiday', holiday: 'Deepavali', pct: 0 });
    expect(on('2026-11-14')).toMatchObject({ kind: 'weekend' });
    expect(on('2026-11-10')).toMatchObject({ isToday: true, pct: 100 });
    expect(view.days).toHaveLength(30);
    expect(view.figures.overloadDays).toBe(2);
  });

  it('lists Aditiya’s tasks with health and flags people', () => {
    expect(view.tasks.map((t) => t.workItemId)).toEqual(['97810', '98324']);
    expect(view.person).toMatchObject({ slug: 'aditiya', initials: 'AD', flag: 'overloaded' });
    expect(view.people.find((p) => p.id === 'shrey')?.flag).toBe('on_leave');
    expect(view.people.find((p) => p.id === 'yasir')?.flag).toBeNull();
  });

  it('shows leave days and free days for others', () => {
    const shrey = buildTimelineView(data, { personId: 'shrey' });
    expect(shrey.month).toBe('2026-11');
    expect(shrey.days.find((d) => d.date === '2026-11-16')).toMatchObject({ kind: 'leave' });
    const yasir = buildTimelineView(data, { personId: 'yasir' });
    expect(yasir.days.find((d) => d.date === '2026-11-20')).toMatchObject({ kind: 'free', pct: 0 });
  });

  it('defaults to the first active person, throws NOT_FOUND for an unknown one, and copes with no people', () => {
    expect(buildTimelineView(data).person?.id).toBe('vaibhav');
    expect(() => buildTimelineView(data, { personId: 'nobody' })).toThrow(
      expect.objectContaining({ code: 'NOT_FOUND' }),
    );
    const none = buildTimelineView(empty);
    expect(none).toMatchObject({ person: null, days: [], tasks: [] });
    expect(timelineViewSchema.safeParse(none).success).toBe(true);
  });
});

describe('buildPeopleView', () => {
  const view = buildPeopleView(data);

  it('passes its schema', () => {
    expect(peopleViewSchema.parse(view)).toEqual(view);
  });

  it('filters "On leave" to exactly Shrey, Vishok and Sanskar', () => {
    const onLeave = view.people.filter((p) => p.status === 'on_leave').map((p) => p.name);
    expect(onLeave.sort()).toEqual(['Sanskar', 'Shrey', 'Vishok']);
    expect(view.counts).toEqual({ all: 6, busy: 2, onLeave: 3, overloaded: 1 });
  });

  it('shows this week’s load and current tasks', () => {
    const aditiya = view.people.find((p) => p.id === 'aditiya');
    expect(aditiya).toMatchObject({ status: 'overloaded', currentTasks: [{ workItemId: '97810' }] });
    expect(pct(aditiya?.thisWeek ?? 0)).toBe(150);
    expect(view.people.find((p) => p.id === 'shrey')?.currentTasks).toMatchObject([{ workItemId: '28143' }]);
  });

  it('marks inactive people and a person with no work as free', () => {
    const input = {
      ...nov2026,
      people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, active: false } : p)),
    };
    const changed = buildPeopleView(teamDataFromInput({ ...input, allocations: [] }, TEAM));
    expect(changed.people.find((p) => p.id === 'yasir')?.status).toBe('inactive');
    expect(changed.people.find((p) => p.id === 'vaibhav')?.status).toBe('free');
  });
});

describe('buildWorkItemsView', () => {
  it('splits Scheduled (11) and Backlog (3) with health per item', () => {
    const scheduled = buildWorkItemsView(data, 'scheduled');
    expect(workItemsViewSchema.parse(scheduled)).toEqual(scheduled);
    expect(scheduled.counts).toEqual({ scheduled: 11, backlog: 3 });
    expect(scheduled.items).toHaveLength(11);
    expect(scheduled.healthCounts.overdue).toBe(3);
    expect(scheduled.items.find((i) => i.id === '80021')).toMatchObject({
      health: 'overdue',
      isReadOnly: false,
      assignees: [{ personId: 'vaibhav', name: 'Vaibhav', allocationId: 'a-80021' }],
    });
    const backlog = buildWorkItemsView(data, 'backlog');
    expect(backlog.items.map((i) => i.id)).toEqual(['100803', '97407', 'manual-referral']);
    expect(backlog.items[1]?.assignees).toEqual([]);
  });

  it('marks Azure DevOps items read-only', () => {
    const ado = {
      ...data,
      workItems: new Map(
        [...data.workItems].map(([id, m]) => [id, { ...m, source: 'azure_devops' as const }]),
      ),
    };
    expect(buildWorkItemsView(ado, 'scheduled').items.every((i) => i.isReadOnly)).toBe(true);
  });
});

describe('buildLeaveView', () => {
  const view = buildLeaveView(data, '2026-11');

  it('passes its schema', () => {
    expect(leaveViewSchema.parse(view)).toEqual(view);
  });

  it('counts 16 leave days in November and lists the register', () => {
    expect(view.leaveDays).toBe(16);
    expect(view.leaves).toHaveLength(5);
    expect(view.leaves.find((l) => l.id === 'l-shrey-annual')).toMatchObject({
      name: 'Shrey',
      workingDays: 9,
    });
    expect(view.holidays.map((h) => h.name)).toEqual(['Karnataka Rajyotsava', 'Deepavali']);
    expect(view.days).toHaveLength(30);
    expect(view.days.find((d) => d.date === '2026-11-10')?.away).toHaveLength(3);
  });

  it('counts a half day as 0.5 and leaves out rejected leave', () => {
    const leaves = [
      {
        ...nov2026.leaves[0]!,
        id: 'half',
        from: '2026-11-23',
        to: '2026-11-24',
        halfLast: true,
        personId: 'yasir',
      },
      { ...nov2026.leaves[0]!, id: 'no', personId: 'yasir', status: 'rejected' as const },
    ];
    const half = buildLeaveView(teamDataFromInput({ ...nov2026, leaves }, TEAM));
    expect(half.leaves).toMatchObject([{ id: 'half', workingDays: 1.5 }]);
    expect(half.month).toBe('2026-11');
  });
});

describe('buildReportsView', () => {
  it('shows 61% for November and 94% for the week of 9 Nov', () => {
    const month = buildReportsView(data, { range: { from: '2026-11-01', to: '2026-11-30' } });
    expect(reportsViewSchema.parse(month)).toEqual(month);
    expect(pct(month.totals.utilisation)).toBe(61);
    expect(month.totals).toMatchObject({ working: 120, leave: 16, available: 104, load: 63, people: 6 });
    expect(month.people.map((p) => p.name)).toContain('Aditiya');
    const week = buildReportsView(data, { range: { from: '2026-11-09', to: '2026-11-15' } });
    expect(pct(week.totals.utilisation)).toBe(94);
  });

  it('uses snapshots for days before today', () => {
    const snapshots = nov2026.people.map((p) => ({
      personId: p.id,
      date: '2026-11-02',
      available: 0,
      load: 0,
      leave: 1,
      overloaded: false,
    }));
    const view = buildReportsView(data, { range: { from: '2026-11-02', to: '2026-11-02' }, snapshots });
    expect(view.totals).toMatchObject({ available: 0, leave: 6 });
  });
});

describe('buildSettingsView', () => {
  const settings = {
    today: '2026-11-10',
    team: {
      id: 'team-1',
      name: 'Frontend',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [5, 1, 2, 3, 4],
      hoursPerDay: 8,
      skills: ['React'],
    },
    peopleCount: 6,
    holidayCalendar: { id: 'cal-1', name: 'India holidays' },
    holidays: [
      { date: '2026-11-09', name: 'Deepavali', half: false },
      { date: '2026-11-01', name: 'Karnataka Rajyotsava', half: false },
    ],
    stateMappings: [
      { rawState: 'new', category: 'in_progress' as const },
      { rawState: 'In Review', category: 'in_progress' as const },
    ],
    reduceMotion: true,
  };

  it('merges the default state map with the organisation’s overrides and sorts days', () => {
    const view = buildSettingsView(settings);
    expect(settingsViewSchema.parse(view)).toEqual(view);
    expect(view.team.workingWeekdays).toEqual([1, 2, 3, 4, 5]);
    expect(view.team.peopleCount).toBe(6);
    expect(view.holidays[0]?.name).toBe('Karnataka Rajyotsava');
    expect(view.stateMappings.find((m) => m.rawState === 'Active')).toEqual({
      rawState: 'Active',
      category: 'in_progress',
      isDefault: true,
    });
    expect(view.stateMappings.some((m) => m.rawState === 'New')).toBe(false);
    expect(view.stateMappings.filter((m) => !m.isDefault).map((m) => m.rawState)).toEqual([
      'In Review',
      'new',
    ]);
    expect(view.user.reduceMotion).toBe(true);
  });
});

describe('helpers', () => {
  it('makes slugs and initials', () => {
    expect(personSlug('  Vishok Kumar ')).toBe('vishok-kumar');
    expect(initials('Vishok Kumar')).toBe('VK');
    expect(initials('Aditiya')).toBe('AD');
    expect(initials('')).toBe('');
  });
});
