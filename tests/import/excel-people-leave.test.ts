/** Excel tracker import (Task 8): the Resources, Leaves and Holidays sheets. */
import { describe, expect, it } from 'vitest';

import { day, type TrackerSpec } from '../fixtures/make-tracker';
import { parseTracker as parse, problemCodes as codes } from '../fixtures/parse-tracker';

const NOV_10_SERIAL = 46336;

describe('parseTrackerWorkbook: Resources', () => {
  it('reads Active No as inactive and other Yes forms as active', async () => {
    const p = await parse({
      Resources: [
        { 'Developer Name': 'A', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'No' },
        { 'Developer Name': 'B', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'y' },
        { 'Developer Name': 'C', 'Role / Skill': 'Dev', 'Active (Yes/No)': true },
        { 'Developer Name': 'D', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'maybe' },
      ],
    });
    expect(p.people.map((x) => x.active)).toEqual([false, true, true, true]);
    expect(p.problems).toEqual([expect.objectContaining({ code: 'not_active_flag', row: 7 })]);
    expect(p.problems[0]?.message).toContain('maybe');
  });

  it('flags a repeated name and a row with no name, and skips blank rows silently', async () => {
    const p = await parse({
      Resources: [
        { 'Developer Name': 'Aditya', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'Yes' },
        { 'Developer Name': 'ADITYA', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'Yes' },
        {},
        { 'Developer Name': null, 'Role / Skill': 'Dev', 'Active (Yes/No)': 'Yes' },
      ],
    });
    expect(p.people).toHaveLength(1);
    expect(p.problems.map((x) => [x.code, x.row])).toEqual([
      ['duplicate_person', 5],
      ['unknown_person', 7],
    ]);
  });

  it('parses Role / Skill into trimmed, deduped skills[] and empty skills when missing', async () => {
    const p = await parse({
      Resources: [
        {
          'Developer Name': 'Vikram',
          'Role / Skill': ' React , TypeScript / react / Next.js / ',
          'Active (Yes/No)': 'Yes',
        },
        { 'Developer Name': 'Shrey', 'Role / Skill': null, 'Active (Yes/No)': 'Yes' },
      ],
    });
    expect(p.people).toMatchObject([
      {
        key: 'vikram',
        skills: ['React', 'TypeScript', 'Next.js'],
        role: 'React , TypeScript / react / Next.js /',
      },
      { key: 'shrey', skills: [], role: null },
    ]);
  });
});

describe('parseTrackerWorkbook: Leaves and Holidays', () => {
  const PEOPLE: TrackerSpec['Resources'] = [
    { 'Developer Name': 'Vishok', 'Role / Skill': 'QA', 'Active (Yes/No)': 'Yes' },
  ];
  const leave = (patch: Record<string, unknown>) => ({
    Developer: 'Vishok',
    'Leave From': day('2026-11-10'),
    'Leave To': day('2026-11-10'),
    'Leave Type': 'Casual',
    'Approval Status': 'Approved',
    ...patch,
  });

  it('reads Date, serial-number and text dates as the same calendar day', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Leaves: [
        leave({ 'Leave Type': 'A' }),
        leave({ 'Leave Type': 'B', 'Leave From': NOV_10_SERIAL, 'Leave To': NOV_10_SERIAL }),
        leave({ 'Leave Type': 'C', 'Leave From': '2026-11-10', 'Leave To': '10-Nov-2026' }),
        leave({ 'Leave Type': 'D', 'Leave From': '10/11/2026', 'Leave To': '10 November 2026' }),
      ],
    });
    expect(p.leaves.map((l) => [l.from, l.to])).toEqual(
      Array.from({ length: 4 }, () => ['2026-11-10', '2026-11-10']),
    );
    expect(p.problems).toEqual([]);
  });

  it('maps Approval Status; unknown or blank is pending with a warning', async () => {
    const values = ['Approved', 'pending', 'Rejected', 'Cancelled', 'Applied', null];
    const p = await parse({
      Resources: PEOPLE,
      Leaves: values.map((v, i) => leave({ 'Approval Status': v, 'Leave Type': `T${i}` })),
    });
    expect(p.leaves.map((l) => l.status)).toEqual([
      'approved',
      'pending',
      'rejected',
      'rejected',
      'pending',
      'pending',
    ]);
    expect(p.problems.map((x) => [x.code, x.row])).toEqual([
      ['unknown_status', 8],
      ['unknown_status', 9],
    ]);
  });

  it('marks a half-day leave type on the last day, and keeps the reason as the note', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Leaves: [leave({ 'Leave Type': 'Half Day', 'Reason / Notes': 'doctor' })],
    });
    expect(p.leaves[0]).toMatchObject({ halfFirst: false, halfLast: true, type: 'Half Day', note: 'doctor' });
  });

  it('skips leave with an unknown person, missing dates or dates out of order', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Leaves: [
        leave({ Developer: 'Ali' }),
        leave({ 'Leave To': null }),
        leave({ 'Leave From': day('2026-11-12') }),
        leave({ 'Leave From': 'next week' }),
      ],
    });
    expect(p.leaves).toEqual([]);
    expect(p.problems.map((x) => [x.code, x.skipped])).toEqual([
      ['unknown_person', true],
      ['no_dates', true],
      ['bad_dates', true],
      ['bad_dates', true],
    ]);
  });

  it('reads holidays, marks "half" ones, and skips undated or unreadable rows', async () => {
    const p = await parse({
      Holidays: [
        { 'Holiday Date': day('2026-11-09'), 'Holiday Name': 'Diwali', Notes: 'Half day' },
        { 'Holiday Date': '2026-12-25', 'Holiday Name': 'Christmas' },
        { 'Holiday Date': null, 'Holiday Name': 'Floating' },
        { 'Holiday Date': '31/02/2026', 'Holiday Name': 'Nope' },
      ],
    });
    expect(p.holidays).toEqual([
      { date: '2026-11-09', name: 'Diwali', half: true, note: 'Half day', sourceRow: 4 },
      { date: '2026-12-25', name: 'Christmas', half: false, note: null, sourceRow: 5 },
    ]);
    expect(codes(p)).toEqual(['no_dates', 'bad_dates']);
  });
});
