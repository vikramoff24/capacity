/** Task 17 additions to the view builders: leave impact, report insights, the Settings connection. */
import { describe, expect, it } from 'vitest';

import type { Leave } from '@/engine/types';
import { leaveImpact } from '@/features/leave';
import { buildReportsView, reportsViewSchema } from '@/features/reports';
import { buildSettingsView, settingsViewSchema } from '@/features/settings';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const data = teamDataFromInput(nov2026, TEAM);
const NOVEMBER = { from: '2026-11-01', to: '2026-11-30' };

const draft = (over: Partial<Leave>): Leave => ({
  id: 'draft',
  personId: 'yasir',
  from: '2026-11-23',
  to: '2026-11-24',
  halfFirst: false,
  halfLast: false,
  type: 'Annual',
  status: 'approved',
  ...over,
});

describe('leaveImpact', () => {
  it('counts working days and lists the person’s overlapping open tasks with their health', () => {
    const impact = leaveImpact(data, draft({ personId: 'vishok' }));
    expect(impact.workingDays).toBe(2);
    expect(impact.affected.map((a) => a.label)).toContain('87628');
    expect(impact.affected.every((a) => a.end >= '2026-11-23')).toBe(true);
  });

  it('counts a half last day as 0.5 and lists nothing for a free person', () => {
    const impact = leaveImpact(
      data,
      draft({ personId: 'shrey', from: '2026-11-25', to: '2026-11-27', halfLast: true }),
    );
    expect(impact.workingDays).toBe(2.5);
    expect(impact.affected).toEqual([]);
  });

  it('ignores holidays and weekends in the working days', () => {
    expect(leaveImpact(data, draft({ from: '2026-11-06', to: '2026-11-09' })).workingDays).toBe(1);
  });
});

describe('buildReportsView insights', () => {
  const month = buildReportsView(data, { range: NOVEMBER });

  it('passes its schema and names the overloaded days', () => {
    expect(reportsViewSchema.parse(month)).toEqual(month);
    expect(month.insights.overloads).toEqual([
      { personId: 'aditiya', name: 'Aditiya', days: ['2026-11-12', '2026-11-13'] },
    ]);
    expect(month.insights.overdue).toBeGreaterThan(0);
    expect(month.insights.atRisk).toBeGreaterThanOrEqual(month.insights.atRiskFromLeave);
  });

  it('lowers November available days by 2 after approved leave for Yasir on 23–24 Nov', () => {
    const withLeave = teamDataFromInput({ ...nov2026, leaves: [...nov2026.leaves, draft({})] }, TEAM);
    const after = buildReportsView(withLeave, { range: NOVEMBER });
    expect(after.totals.available).toBe(month.totals.available - 2);
  });

  it('takes past overloads from snapshots', () => {
    const snapshots = [
      { personId: 'yasir', date: '2026-11-02', available: 1, load: 2, leave: 0, overloaded: true },
    ];
    const view = buildReportsView(data, { range: { from: '2026-11-02', to: '2026-11-02' }, snapshots });
    expect(view.insights.overloads).toEqual([{ personId: 'yasir', name: 'Yasir', days: ['2026-11-02'] }]);
  });
});

describe('buildSettingsView connection', () => {
  const base = {
    today: '2026-11-10',
    team: {
      id: 'team-1',
      name: 'Frontend',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      skills: [],
    },
    peopleCount: 6,
    holidayCalendar: null,
    holidays: [],
    stateMappings: [],
    reduceMotion: false,
  };

  it('is null without a connection and passes the safe connection through', () => {
    expect(buildSettingsView(base).connection).toBeNull();
    const connection = {
      organizationUrl: 'https://dev.azure.com/acme',
      project: 'Acme',
      areaPath: 'Acme\\Frontend',
      tokenLast4: 'abcd',
      tokenExpiresOn: '2027-02-28',
      status: 'connected' as const,
      startField: 'Microsoft.VSTS.Scheduling.StartDate',
      endField: 'Microsoft.VSTS.Scheduling.FinishDate',
      useIterationDates: true,
      lastSuccessAt: '2026-11-10T05:00:00.000Z',
      lastErrorCode: null,
      recentRuns: [
        {
          id: 'run-1',
          startedAt: '2026-11-10T05:00:00.000Z',
          finishedAt: '2026-11-10T05:00:02.000Z',
          trigger: 'schedule' as const,
          outcome: 'ok' as const,
          created: 0,
          updated: 3,
          markedMissing: 0,
          errorCode: null,
        },
      ],
    };
    const view = buildSettingsView({ ...base, connection });
    expect(settingsViewSchema.parse(view)).toEqual(view);
    expect(view.connection).toEqual(connection);
  });
});
