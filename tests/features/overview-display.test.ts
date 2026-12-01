/** Display helpers of the Overview panels, over the November fixture (canvas "Overview"). */
import { describe, expect, it } from 'vitest';

import {
  attentionRows,
  awayGroups,
  buildOverviewView,
  capacityStatus,
  greetingPart,
  initials,
  loadBars,
  weekColumns,
  weekEvents,
} from '@/features/overview';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const view = buildOverviewView(teamDataFromInput(nov2026, TEAM));

describe('overview display helpers', () => {
  it('greets by the time of day', () => {
    expect(greetingPart(null)).toBe('neutral');
    expect(greetingPart(8)).toBe('morning');
    expect(greetingPart(13)).toBe('afternoon');
    expect(greetingPart(19)).toBe('evening');
  });

  it('takes two letters as initials', () => {
    expect(initials('Vaibhav')).toBe('VA');
    expect(initials('Ana Lopez')).toBe('AL');
    expect(initials('')).toBe('–');
  });

  it('words the Needs attention entries like the canvas', () => {
    const rows = attentionRows(view);
    expect(rows[0]).toMatchObject({
      initials: 'VA',
      title: '80021 PA linked PHARMA Automation – Claims',
      tag: 'Overdue',
      detail: 'Vaibhav · ended 4 Nov',
    });
    expect(rows.find((r) => r.title === '28143')).toMatchObject({
      tag: 'At risk',
      detail: 'Shrey · due 11 Nov, on leave',
    });
    expect(rows.at(-1)).toMatchObject({
      initials: 'AD',
      title: 'Overloaded 12–13 Nov',
      tag: 'Over',
      detail: 'Aditiya · 200%',
    });
  });

  it('rates the week by utilisation', () => {
    expect(capacityStatus(0.94)).toBe('Tight');
    expect(capacityStatus(0.5)).toBe('On track');
    expect(capacityStatus(1.2)).toBe('Over');
  });

  it('highlights the overloaded person on Team load', () => {
    const bars = loadBars(view);
    expect(bars).toHaveLength(6);
    expect(bars.find((b) => b.id === 'aditiya')).toMatchObject({ highlight: true, tip: '200% on 12–13 Nov' });
    expect(bars.find((b) => b.id === 'vaibhav')).toMatchObject({ label: 'VA', tip: 'Vaibhav · 95%' });
  });

  it('groups who is away by leave type, then holidays', () => {
    expect(awayGroups(view)).toEqual([
      {
        id: 'Annual',
        heading: 'Annual leave',
        rows: [
          { id: 'l-shrey-annual', name: 'Shrey', dates: '10–20 Nov' },
          { id: 'l-vishok-annual', name: 'Vishok', dates: '10–11 Nov' },
        ],
      },
      {
        id: 'Sick',
        heading: 'Sick leave',
        rows: [{ id: 'l-sanskar-sick', name: 'Sanskar', dates: '10 Nov' }],
      },
      {
        id: 'holidays',
        heading: 'Holidays',
        rows: [{ id: '2026-11-09', name: 'Deepavali', dates: 'Mon 9 Nov' }],
      },
    ]);
  });

  it('lays the week strip out on the working days and the holiday', () => {
    expect(weekColumns(view).map((c) => `${c.weekday} ${c.day}`)).toEqual([
      'Mon 9',
      'Tue 10',
      'Wed 11',
      'Thu 12',
      'Fri 13',
    ]);
    const events = weekEvents(view);
    expect(events[0]).toMatchObject({ tone: 'holiday', title: 'Deepavali', start: 1, span: 1 });
    expect(events.find((e) => e.id === 'l-shrey-annual')).toMatchObject({ tone: 'leave', start: 2, span: 4 });
    expect(events.find((e) => e.tone === 'over')).toMatchObject({
      title: 'Aditiya · 200%',
      start: 4,
      span: 2,
    });
  });
});
