/** Task 17: `exportReport` writes the Reports table as Excel or CSV. */
import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';

import { buildReportsView, EXPORT_HEADER, exportFileName, exportReport } from '@/features/reports';
import { teamDataFromInput } from '@/lib/team-data';

import { nov2026 } from '../fixtures/nov-2026';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const november = buildReportsView(teamDataFromInput(nov2026, TEAM), {
  range: { from: '2026-11-01', to: '2026-11-30' },
});

describe('exportReport', () => {
  it('writes an xlsx with the header row and 6 data rows', async () => {
    const buffer = await exportReport(november, 'xlsx');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(buffer).buffer);
    const sheet = workbook.worksheets[0]!;
    const values = sheet.getSheetValues().filter(Boolean) as unknown[][];
    expect(values[0]?.slice(1)).toEqual([
      'Person',
      'Working',
      'Leave',
      'Available',
      'Assigned',
      'Free',
      'Over days',
      'Utilisation',
    ]);
    expect(values).toHaveLength(7);
    const aditiya = values.find((row) => row[1] === 'Aditiya');
    expect(aditiya?.[7]).toBe(2);
    expect(sheet.getColumn(EXPORT_HEADER.length).numFmt).toBe('0%');
  });

  it('writes a csv with whole-percent utilisation', async () => {
    const text = (await exportReport(november, 'csv')).toString('utf8');
    const lines = text.trim().split(/\r?\n/);
    expect(lines[0]).toBe('Person,Working,Leave,Available,Assigned,Free,Over days,Utilisation');
    expect(lines).toHaveLength(7);
    expect(lines.find((l) => l.startsWith('Aditiya,'))).toMatch(/,2,\d+%$/);
  });

  it('names the file after the range', () => {
    expect(exportFileName(november, 'csv')).toBe('capacity-report-2026-11-01-to-2026-11-30.csv');
  });
});
