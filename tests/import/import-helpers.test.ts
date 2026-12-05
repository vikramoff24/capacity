/** Excel import helpers (Task 8): cell values, dates and sheet layout edge cases. */
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { cellLink, cellScalar, scalarText } from '@/import/cells';
import { readDate, readRange } from '@/import/dates';
import { parseTrackerWorkbook } from '@/import/excel';

import { day, makeTracker } from '../fixtures/make-tracker';
import { parseTracker as parse } from '../fixtures/parse-tracker';

describe('cell values', () => {
  it('resolves rich text, hyperlinks, formulas and errors', () => {
    expect(cellScalar({ richText: [{ text: 'Claims ' }, { text: 'export' }] })).toBe('Claims export');
    expect(cellScalar({ text: 'x', hyperlink: 'https://a' })).toBe('x');
    expect(cellScalar({ formula: 'A1', result: 3 })).toBe(3);
    expect(cellScalar({ formula: 'A1', date1904: false })).toBeNull();
    expect(cellScalar({ error: '#N/A' })).toBeNull();
    expect(cellScalar(undefined)).toBeNull();
  });

  it('reads links and text', () => {
    expect(cellLink('https://a')).toBeNull();
    expect(cellLink(null)).toBeNull();
    expect(scalarText(day('2026-11-10'))).toBe('2026-11-10T00:00:00.000Z');
    expect(scalarText('   ')).toBeNull();
    expect(scalarText(false)).toBe('false');
  });
});

describe('readDate and readRange', () => {
  it.each([
    [true, 'invalid'],
    [new Date(Number.NaN), 'invalid'],
    [0, 'invalid'],
    ['  ', 'empty'],
    ['10 Foo 2026', 'invalid'],
    ['2026-13-01', 'invalid'],
    ['tomorrow', 'invalid'],
  ])('reads %s as %s', (value, kind) => {
    expect(readDate(value).kind).toBe(kind);
  });

  it('reads a date-time string and a fractional serial as the calendar day', () => {
    expect(readDate('2026-11-10T23:30:00')).toEqual({ kind: 'date', date: '2026-11-10' });
    expect(readDate(46336.75)).toEqual({ kind: 'date', date: '2026-11-10' });
    expect(readDate('1.12.2026')).toEqual({ kind: 'date', date: '2026-12-01' });
  });

  it('orders the range checks: unreadable, then missing, then reversed', () => {
    const d = (date: string) => ({ kind: 'date' as const, date });
    expect(readRange({ kind: 'empty' }, { kind: 'invalid' })).toEqual({ kind: 'bad_dates' });
    expect(readRange(d('2026-11-02'), { kind: 'empty' })).toEqual({ kind: 'no_dates' });
    expect(readRange(d('2026-11-02'), d('2026-11-02'))).toEqual({
      kind: 'range',
      start: '2026-11-02',
      end: '2026-11-02',
    });
  });
});

describe('sheet layout', () => {
  it('finds columns by header in any order, ignores blank headers and tolerates missing optional columns', async () => {
    const wb = new ExcelJS.Workbook();
    const headers: Record<string, (string | null)[]> = {
      resources: [null, 'active (yes/no)', ' developer  name '],
      Leaves: ['Developer', 'Leave From', 'Leave To'],
      Holidays: ['Holiday Name', 'Holiday Date'],
    };
    Object.entries(headers).forEach(([name, cols]) => {
      const ws = wb.addWorksheet(name);
      cols.forEach((h, i) => {
        ws.getCell(3, i + 1).value = h === null ? '  ' : h;
      });
    });
    const resources = wb.getWorksheet('resources');
    if (!resources) throw new Error('no resources sheet');
    resources.getCell(4, 2).value = 'No';
    resources.getCell(4, 3).value = 'Aditya';
    const buf = new Uint8Array(await wb.xlsx.writeBuffer()).slice().buffer;
    const p = await parseTrackerWorkbook(buf, { includeAssignments: false });
    expect(p.people).toEqual([
      { key: 'aditya', name: 'Aditya', role: null, skills: [], team: null, active: false, sourceRow: 4 },
    ]);
  });

  it('fills gaps: unnamed holidays, untyped leave, rows without a developer, items dated by a later row', async () => {
    const p = await parse({
      Resources: [{ 'Developer Name': 'Vishok', 'Role / Skill': 'QA', 'Active (Yes/No)': 'Yes' }],
      Holidays: [{ 'Holiday Date': day('2026-11-09') }],
      Leaves: [
        { Developer: 'Vishok', 'Leave From': day('2026-11-10'), 'Leave To': day('2026-11-10') },
        { Developer: null, 'Leave From': day('2026-11-11'), 'Leave To': day('2026-11-11') },
      ],
      Assignments: [
        { Developer: 'Vishok', 'Project / CR / Task': 'Later', Status: 'New' },
        {
          Developer: 'Vishok',
          'Project / CR / Task': 'later',
          'Start Date': day('2026-11-03'),
          'End Date': day('2026-11-05'),
          Status: 'New',
        },
      ],
    });
    expect(p.holidays[0]).toMatchObject({ name: '', half: false });
    expect(p.leaves).toEqual([expect.objectContaining({ type: 'Other', status: 'pending' })]);
    expect(p.workItems[0]).toMatchObject({ start: '2026-11-03', end: '2026-11-05' });
    expect(p.problems.find((x) => x.sheet === 'Leaves' && x.code === 'unknown_person')?.message).toBe(
      'This row has no developer; this leave is skipped.',
    );
  });

  it('accepts the tracker built by the fixture with no data rows', async () => {
    const p = await parseTrackerWorkbook(await makeTracker({}), { includeAssignments: true });
    expect(p).toEqual({ people: [], leaves: [], holidays: [], workItems: [], allocations: [], problems: [] });
  });
});
