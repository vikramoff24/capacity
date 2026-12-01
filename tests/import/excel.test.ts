/** Excel tracker import (Task 8): the lead's workbook shape → an import preview with problems. */
import { describe, expect, it } from 'vitest';

import { parseTrackerWorkbook } from '@/import/excel';

import { day, linked, makeTracker, type TrackerSpec } from '../fixtures/make-tracker';
import { ADO_URL, parseTracker as parse, problemCodes as codes } from '../fixtures/parse-tracker';

const LEAD_WORKBOOK: TrackerSpec = {
  allocationFormat: '0%',
  Resources: [
    { 'Developer Name': 'Aditya', 'Role / Skill': 'Backend', Team: 'Claims', 'Active (Yes/No)': 'Yes' },
    { 'Developer Name': '  Vishok   Kumar ', 'Role / Skill': 'QA', Team: 'Claims', 'Active (Yes/No)': 'Yes' },
    { 'Developer Name': 'Yasir', 'Role / Skill': null, Team: 'Claims', 'Active (Yes/No)': null },
  ],
  Assignments: [
    {
      Developer: 'aditya ',
      'Project / CR / Task': linked('97810', 'Claims export'),
      'Start Date': day('2026-11-10'),
      'End Date': day('2026-11-13'),
      Status: 'In Progress',
      'Allocation %': 0.5,
      Notes: 'given 8 days',
    },
    {
      Developer: 'Ali',
      'Project / CR / Task': 'Referral fix',
      'Start Date': day('2026-11-02'),
      'End Date': day('2026-11-04'),
      Status: 'Not Started',
      'Allocation %': 1,
    },
    { Developer: 'Yasir', 'Project / CR / Task': 'Next up: audit log', Status: 'Not Started' },
  ],
  Leaves: [
    {
      Developer: 'Vishok Kumar',
      'Leave From': day('2026-11-23'),
      'Leave To': day('2026-11-24'),
      'Leave Type': 'Annual',
      'Approval Status': 'Approved',
    },
    {
      Developer: 'vishok kumar',
      'Leave From': day('2026-11-23'),
      'Leave To': day('2026-11-24'),
      'Leave Type': 'Annual',
      'Approval Status': 'Approved',
    },
  ],
  Holidays: [{ 'Holiday Date': day('2026-11-09'), 'Holiday Name': 'Diwali' }],
};

describe("parseTrackerWorkbook: the lead's workbook", () => {
  it('builds people, leave, holidays, items and allocations with the expected problems', async () => {
    const p = await parse(LEAD_WORKBOOK);
    expect(p.people).toHaveLength(3);
    expect(p.leaves).toHaveLength(1);
    expect(p.holidays).toHaveLength(1);
    expect(p.workItems).toHaveLength(3);
    expect(p.allocations).toHaveLength(2);
    expect([...codes(p)].sort()).toEqual(
      ['duplicate_leave', 'missing_role', 'no_dates', 'not_active_flag', 'unknown_person'].sort(),
    );
  });

  it('matches "aditya " to Aditya (trimmed, case-insensitive) — Review Focus 4', async () => {
    const p = await parse(LEAD_WORKBOOK);
    const item = p.workItems.find((w) => w.externalId === '97810');
    expect(p.allocations).toContainEqual(
      expect.objectContaining({ personKey: 'aditya', workItemKey: item?.key, pinnedPct: 50 }),
    );
  });

  it('flags a name not in Resources, keeps the item and skips only the allocation', async () => {
    const p = await parse(LEAD_WORKBOOK);
    const problem = p.problems.find((x) => x.code === 'unknown_person');
    expect(problem).toMatchObject({ sheet: 'Assignments', row: 5, skipped: true });
    expect(problem?.message).toContain('Ali');
    expect(p.workItems.map((w) => w.title)).toContain('Referral fix');
    expect(p.allocations.map((a) => a.personKey)).not.toContain('ali');
  });

  it('puts a row without dates in the backlog with a warning — Review Focus 2', async () => {
    const p = await parse(LEAD_WORKBOOK);
    expect(p.workItems.find((w) => w.title === 'Next up: audit log')).toMatchObject({
      start: null,
      end: null,
    });
    expect(p.problems.find((x) => x.code === 'no_dates')).toMatchObject({
      sheet: 'Assignments',
      row: 6,
      skipped: false,
    });
  });

  it('takes the work item id and url from the Task hyperlink', async () => {
    const p = await parse(LEAD_WORKBOOK);
    expect(p.workItems[0]).toMatchObject({
      externalId: '97810',
      url: ADO_URL,
      title: 'Claims export',
      source: 'excel',
      rawState: 'In Progress',
      stateCategory: 'in_progress',
      start: '2026-11-10',
      end: '2026-11-13',
      notes: 'given 8 days',
    });
  });

  it('keeps one of two identical leave rows and flags the second', async () => {
    const p = await parse(LEAD_WORKBOOK);
    expect(p.leaves[0]).toMatchObject({
      personKey: 'vishok kumar',
      from: '2026-11-23',
      to: '2026-11-24',
      type: 'Annual',
      status: 'approved',
      halfFirst: false,
      halfLast: false,
    });
    expect(p.problems.find((x) => x.code === 'duplicate_leave')).toMatchObject({
      sheet: 'Leaves',
      row: 5,
      skipped: true,
    });
  });

  it('treats an empty Active flag as active, with a warning; also flags a missing role', async () => {
    const p = await parse(LEAD_WORKBOOK);
    expect(p.people.find((x) => x.key === 'yasir')).toMatchObject({
      name: 'Yasir',
      active: true,
      role: null,
    });
    expect(
      p.problems
        .filter((x) => x.sheet === 'Resources' && x.row === 6)
        .map((x) => x.code)
        .sort(),
    ).toEqual(['missing_role', 'not_active_flag']);
    expect(p.people.find((x) => x.key === 'vishok kumar')).toMatchObject({
      name: 'Vishok Kumar',
      role: 'QA',
      team: 'Claims',
    });
  });

  it('leaves out assignments, and their problems, when includeAssignments is false', async () => {
    const p = await parse({ ...LEAD_WORKBOOK, omit: ['Assignments'] }, false);
    expect(p.workItems).toEqual([]);
    expect(p.allocations).toEqual([]);
    expect(p.problems.some((x) => x.sheet === 'Assignments')).toBe(false);
    expect(p.people).toHaveLength(3);
  });
});

describe('parseTrackerWorkbook: workbook shape', () => {
  it('rejects a workbook without a required sheet', async () => {
    await expect(parse({ omit: ['Leaves'] })).rejects.toThrow('The workbook has no "Leaves" sheet.');
    await expect(parse({ omit: ['Assignments'] })).rejects.toThrow('"Assignments"');
  });

  it('rejects a sheet whose header row lacks a required column', async () => {
    const buf = await makeTracker({});
    const ExcelJS = (await import('exceljs')).default;
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(Buffer.from(buf));
    const ws = wb.getWorksheet('Holidays');
    if (!ws) throw new Error('fixture has no Holidays sheet');
    ws.getCell(3, 1).value = 'Date';
    const broken = new Uint8Array(await wb.xlsx.writeBuffer()).slice().buffer;
    await expect(parseTrackerWorkbook(broken, { includeAssignments: false })).rejects.toThrow(
      'The "Holidays" sheet has no "Holiday Date" column in row 3.',
    );
  });

  it('rejects a file that is not a workbook', async () => {
    await expect(parseTrackerWorkbook(new ArrayBuffer(8), { includeAssignments: false })).rejects.toThrow(
      'That file is not an Excel workbook.',
    );
  });
});
