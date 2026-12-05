/** Excel tracker import (Task 8): the Assignments sheet → work items and allocations. */
import { describe, expect, it } from 'vitest';

import { day, linked, type TrackerSpec } from '../fixtures/make-tracker';
import { ADO_URL, parseTracker as parse, problemCodes as codes } from '../fixtures/parse-tracker';

describe('parseTrackerWorkbook: Assignments', () => {
  const PEOPLE: TrackerSpec['Resources'] = [
    { 'Developer Name': 'Aditya', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'Yes' },
    { 'Developer Name': 'Yasir', 'Role / Skill': 'Dev', 'Active (Yes/No)': 'Yes' },
  ];
  const row = (patch: Record<string, unknown>) => ({
    Developer: 'Aditya',
    'Project / CR / Task': 'Task',
    'Start Date': day('2026-11-02'),
    'End Date': day('2026-11-06'),
    Status: 'In Progress',
    ...patch,
  });

  it('flags end before start and unreadable dates as bad_dates, with null dates', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Assignments: [
        row({
          'Project / CR / Task': 'Backwards',
          'Start Date': day('2026-11-20'),
          'End Date': day('2026-11-18'),
        }),
        row({ 'Project / CR / Task': 'Soon', 'Start Date': 'soon' }),
      ],
    });
    expect(p.workItems.map((w) => [w.title, w.start, w.end])).toEqual([
      ['Backwards', null, null],
      ['Soon', null, null],
    ]);
    expect(p.allocations.map((a) => [a.start, a.end])).toEqual([
      [null, null],
      [null, null],
    ]);
    expect(codes(p)).toEqual(['bad_dates', 'bad_dates']);
  });

  it('flags a row with only one date as no_dates', async () => {
    const p = await parse({ Resources: PEOPLE, Assignments: [row({ 'End Date': null })] });
    expect(p.workItems[0]).toMatchObject({ start: null, end: null });
    expect(codes(p)).toEqual(['no_dates']);
  });

  it('merges rows for the same work item: one item spanning both, one allocation per person', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Assignments: [
        row({ 'Project / CR / Task': linked('97810', 'Claims export') }),
        row({
          Developer: 'Yasir',
          'Project / CR / Task': `Claims export DB part ${ADO_URL}`,
          'Start Date': day('2026-11-04'),
          'End Date': day('2026-11-11'),
        }),
        row({ Developer: 'Yasir', 'Project / CR / Task': ADO_URL, 'Start Date': null, 'End Date': null }),
      ],
    });
    expect(p.workItems).toHaveLength(1);
    expect(p.workItems[0]).toMatchObject({
      externalId: '97810',
      title: 'Claims export',
      start: '2026-11-02',
      end: '2026-11-11',
    });
    expect(p.allocations.map((a) => [a.personKey, a.start, a.end])).toEqual([
      ['aditya', '2026-11-02', '2026-11-06'],
      ['yasir', '2026-11-04', '2026-11-11'],
    ]);
    expect(p.problems.map((x) => [x.code, x.row, x.skipped])).toEqual([
      ['no_dates', 6, false],
      ['duplicate_allocation', 6, true],
    ]);
  });

  it('merges rows without a link by title, and titles a bare link "Work item <id>"', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Assignments: [
        row({ 'Project / CR / Task': ' Referral  fix ' }),
        row({
          Developer: 'Yasir',
          'Project / CR / Task': 'referral fix',
          'Start Date': null,
          'End Date': null,
        }),
        row({
          'Project / CR / Task': {
            text: ADO_URL.replace('97810', '555'),
            hyperlink: ADO_URL.replace('97810', '555'),
          },
        }),
        row({ 'Project / CR / Task': { text: 'Linked elsewhere', hyperlink: 'https://example.com/x' } }),
      ],
    });
    expect(p.workItems.map((w) => [w.title, w.externalId, w.url])).toEqual([
      ['Referral fix', null, null],
      ['Work item 555', '555', ADO_URL.replace('97810', '555')],
      ['Linked elsewhere', null, 'https://example.com/x'],
    ]);
  });

  it('flags a row with no developer or no task and keeps what it can', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Assignments: [
        row({ Developer: null, 'Project / CR / Task': 'Unassigned' }),
        row({ 'Project / CR / Task': null }),
      ],
    });
    expect(p.workItems.map((w) => w.title)).toEqual(['Unassigned']);
    expect(p.allocations).toEqual([]);
    expect(p.problems.map((x) => [x.code, x.row, x.skipped])).toEqual([
      ['unknown_person', 4, true],
      ['no_title', 5, true],
    ]);
  });

  it('maps Status to a state category; unknown or blank counts as in progress with a warning', async () => {
    const statuses = ['Not Started', 'in progress', 'Completed', 'Cancelled', 'On Hold', 'Blocked?', null];
    const p = await parse({
      Resources: PEOPLE,
      Assignments: statuses.map((s, i) => row({ 'Project / CR / Task': `T${i}`, Status: s })),
    });
    expect(p.workItems.map((w) => [w.rawState, w.stateCategory])).toEqual([
      ['Not Started', 'not_started'],
      ['in progress', 'in_progress'],
      ['Completed', 'done'],
      ['Cancelled', 'removed'],
      ['On Hold', 'not_started'],
      ['Blocked?', 'in_progress'],
      ['', 'in_progress'],
    ]);
    expect(codes(p)).toEqual(['unknown_status', 'unknown_status']);
  });

  it('normalises Allocation % from fractions, percent-formatted cells, whole numbers and text', async () => {
    const values = [0.5, 1, 1.5, 50, '75%', '0.25', '', 'lots', { formula: 'A1', result: 0.5 }];
    const p = await parse({
      Resources: PEOPLE,
      Assignments: values.map((v, i) => row({ 'Project / CR / Task': `T${i}`, 'Allocation %': v })),
    });
    expect(p.allocations.map((a) => a.pinnedPct)).toEqual([50, 100, 1.5, 50, 75, 25, null, null, 50]);
    const pct = await parse({
      allocationFormat: '0%',
      Resources: PEOPLE,
      Assignments: [row({ 'Allocation %': 1.5 })],
    });
    expect(pct.allocations[0]?.pinnedPct).toBe(150);
  });

  it('keeps estimateDays and remainingDays null for Excel assignments per A3', async () => {
    const p = await parse({
      Resources: PEOPLE,
      Assignments: [row({ 'Project / CR / Task': 'Excel task', 'Allocation %': 0.5 })],
    });
    expect(p.workItems[0]).toMatchObject({ estimateDays: null, remainingDays: null });
  });
});
