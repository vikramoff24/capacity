/**
 * Imports the lead's Excel tracker (`DeveloperCapacityLeaveTracker.xlsx`, design doc §1 and §8.2) as an
 * `ImportPreview`: Resources → people, Leaves → leave, Holidays → holidays and, when asked, Assignments →
 * `excel` work items and allocations. Pure parsing: nothing is written; Task 9's commit does that.
 */
import ExcelJS from 'exceljs';

import { readSheet } from './sheet';
import { ASSIGNMENTS, ASSIGNMENTS_REQUIRED, parseAssignments } from './tracker-assignments';
import { HOLIDAYS, HOLIDAYS_REQUIRED, parseHolidays } from './tracker-holidays';
import { LEAVES, LEAVES_REQUIRED, parseLeaves } from './tracker-leaves';
import { parseResources, RESOURCES, RESOURCES_REQUIRED } from './tracker-resources';
import {
  type ImportPreview,
  importPreviewSchema,
  type ParseTrackerOptions,
  TrackerFormatError,
} from './types';

async function loadWorkbook(buf: ArrayBuffer): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(buf);
  } catch {
    throw new TrackerFormatError('That file is not an Excel workbook.');
  }
  return wb;
}

const NO_ASSIGNMENTS: Pick<ImportPreview, 'workItems' | 'allocations' | 'problems'> = {
  workItems: [],
  allocations: [],
  problems: [],
};

/**
 * Parses the workbook into a preview with problems flagged. Throws `TrackerFormatError` (a message safe
 * to show) when the file isn't a workbook or lacks a sheet or required column.
 */
export async function parseTrackerWorkbook(
  buf: ArrayBuffer,
  opts: ParseTrackerOptions,
): Promise<ImportPreview> {
  const wb = await loadWorkbook(buf);
  const resources = parseResources(readSheet(wb, RESOURCES.sheet, RESOURCES_REQUIRED));
  const known = new Set(resources.people.map((p) => p.key));
  const leaves = parseLeaves(readSheet(wb, LEAVES.sheet, LEAVES_REQUIRED), known);
  const holidays = parseHolidays(readSheet(wb, HOLIDAYS.sheet, HOLIDAYS_REQUIRED));
  const assignments = opts.includeAssignments
    ? parseAssignments(readSheet(wb, ASSIGNMENTS.sheet, ASSIGNMENTS_REQUIRED), known)
    : NO_ASSIGNMENTS;
  return importPreviewSchema.parse({
    people: resources.people,
    leaves: leaves.leaves,
    holidays: holidays.holidays,
    workItems: assignments.workItems,
    allocations: assignments.allocations,
    problems: [...resources.problems, ...leaves.problems, ...holidays.problems, ...assignments.problems],
  });
}
