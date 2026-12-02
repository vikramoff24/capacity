import ExcelJS from 'exceljs';
import Papa from 'papaparse';

import type { ExportFormat } from '../schema/export-params-schema';
import type { ReportsView } from '../types/reports-view';

export const EXPORT_HEADER = [
  'Person',
  'Working',
  'Leave',
  'Available',
  'Assigned',
  'Free',
  'Over days',
  'Utilisation',
] as const;

export const EXPORT_CONTENT_TYPES: Record<ExportFormat, string> = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  csv: 'text/csv; charset=utf-8',
};

const SHEET_NAME = 'Report';
const PERCENT = 100;
const COLUMN_WIDTH = 14;

type Row = [string, number, number, number, number, number, number, number];

/** One row per person, in the view's order: days as numbers, utilisation as a fraction (0.61). */
const rowsOf = (summary: ReportsView): Row[] =>
  summary.people.map((p) => [
    p.name,
    p.working,
    p.leave,
    p.available,
    p.load,
    p.free,
    p.overloadDays,
    p.utilisation,
  ]);

async function toXlsx(summary: ReportsView): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(SHEET_NAME);
  sheet.addRow([...EXPORT_HEADER]).font = { bold: true };
  for (const row of rowsOf(summary)) sheet.addRow(row);
  sheet.columns.forEach((column) => {
    column.width = COLUMN_WIDTH;
  });
  sheet.getColumn(EXPORT_HEADER.length).numFmt = '0%';
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

function toCsv(summary: ReportsView): Buffer {
  const rows = rowsOf(summary).map(([name, working, leave, available, load, free, over, utilisation]) => [
    name,
    working,
    leave,
    available,
    load,
    free,
    over,
    `${Math.round(utilisation * PERCENT)}%`,
  ]);
  return Buffer.from(Papa.unparse({ fields: [...EXPORT_HEADER], data: rows }), 'utf8');
}

/**
 * The Reports table as a file (canvas "Reports" ↓ Excel / ↓ CSV): a header row, then one row per person with
 * working, leave, available, assigned and free days, over days and utilisation. Server-only (exceljs).
 */
export async function exportReport(summary: ReportsView, format: ExportFormat): Promise<Buffer> {
  return format === 'xlsx' ? toXlsx(summary) : toCsv(summary);
}

/** `capacity-report-2026-11-01-to-2026-11-30.xlsx`. */
export const exportFileName = (summary: Pick<ReportsView, 'from' | 'to'>, format: ExportFormat): string =>
  `capacity-report-${summary.from}-to-${summary.to}.${format}`;
