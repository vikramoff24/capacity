/**
 * Builds an in-memory copy of the lead's `DeveloperCapacityLeaveTracker.xlsx` shape for import tests:
 * a title in row 1, a blank row 2, headers in row 3 and data from row 4 (design doc §1, plan Task 8).
 * No real workbook is kept in the repo.
 */
import ExcelJS from 'exceljs';

export type TrackerCell = ExcelJS.CellValue;
export type TrackerRow = Record<string, TrackerCell>;

export const TRACKER_HEADERS = {
  Resources: ['Developer Name', 'Role / Skill', 'Team', 'Active (Yes/No)'],
  Assignments: [
    'Developer',
    'Project / CR / Task',
    'Start Date',
    'End Date',
    'Status',
    'Allocation %',
    'Working Days',
    'Notes',
  ],
  Leaves: ['Developer', 'Leave From', 'Leave To', 'Leave Type', 'Approval Status', 'Days', 'Reason / Notes'],
  Holidays: ['Holiday Date', 'Holiday Name', 'Notes'],
} as const;

export type TrackerSheet = keyof typeof TRACKER_HEADERS;

export interface TrackerSpec {
  Resources?: TrackerRow[];
  Assignments?: TrackerRow[];
  Leaves?: TrackerRow[];
  Holidays?: TrackerRow[];
  /** Sheets to leave out of the workbook entirely. */
  omit?: TrackerSheet[];
  /** Number format for the Allocation % column (the lead's sheet uses `0%`). */
  allocationFormat?: string;
}

const HEADER_ROW = 3;
const SHEETS: TrackerSheet[] = ['Resources', 'Assignments', 'Leaves', 'Holidays'];

/** A date cell as exceljs reads it back: UTC midnight. */
export const day = (iso: string): Date => new Date(`${iso}T00:00:00.000Z`);

/** A Task cell hyperlinked to an Azure DevOps work item. */
export const linked = (id: string, text: string): TrackerCell => ({
  text,
  hyperlink: `https://dev.azure.com/acme/claims/_workitems/edit/${id}`,
});

function addSheet(wb: ExcelJS.Workbook, name: TrackerSheet, spec: TrackerSpec): void {
  const ws = wb.addWorksheet(name);
  const headers = TRACKER_HEADERS[name];
  ws.getCell(1, 1).value = `${name} — Developer Capacity & Leave Tracker`;
  headers.forEach((h, i) => {
    ws.getCell(HEADER_ROW, i + 1).value = h;
  });
  (spec[name] ?? []).forEach((row, r) => {
    headers.forEach((h, c) => {
      const cell = ws.getCell(HEADER_ROW + 1 + r, c + 1);
      cell.value = row[h] ?? null;
      if (h === 'Allocation %' && spec.allocationFormat) cell.numFmt = spec.allocationFormat;
    });
  });
}

export async function makeTracker(spec: TrackerSpec): Promise<ArrayBuffer> {
  const wb = new ExcelJS.Workbook();
  SHEETS.filter((s) => !spec.omit?.includes(s)).forEach((s) => addSheet(wb, s, spec));
  const written = await wb.xlsx.writeBuffer();
  return new Uint8Array(written).slice().buffer;
}
