/**
 * The import preview shared by every importer (Excel tracker in Task 8, Azure DevOps CSV in Task 9) and
 * consumed by the commit (Task 9) and the Settings → Import screen (Task 17).
 *
 * `New*` rows are plain data: no organisation, team or database ids. They link to each other through
 * import-local keys, which the commit resolves to ids:
 * - **person key** = `personKey(name)`: the name trimmed, inner whitespace collapsed, lower-cased.
 *   "Aditya", "aditya " and "ADITYA" are the same person (Review Focus 4).
 * - **work item key** = `id:<externalId>` when the source gives an id, else `title:<normalised title>`.
 *
 * `sourceRow` is the 1-based spreadsheet (or CSV) row the record came from, for the preview.
 */
import { z } from 'zod';

import { LEAVE_STATUSES, STATE_CATEGORIES, WORK_ITEM_SOURCES } from '@/lib/domain';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const isoDate = z.string().regex(ISO_DATE);
const key = z.string().min(1);
const sourceRow = z.number().int().positive();

const ordered = (v: { start: string | null; end: string | null }) =>
  v.start === null || v.end === null || v.end >= v.start;

export const newPersonSchema = z.object({
  key,
  name: z.string().min(1),
  role: z.string().nullable(),
  skills: z.array(z.string()).default([]),
  /** The tracker's Team column, kept for the preview; the commit puts everyone in the chosen team. */
  team: z.string().nullable(),
  active: z.boolean(),
  sourceRow,
});

export const newLeaveSchema = z
  .object({
    personKey: key,
    from: isoDate,
    to: isoDate,
    halfFirst: z.boolean(),
    halfLast: z.boolean(),
    type: z.string(),
    status: z.enum(LEAVE_STATUSES),
    note: z.string().nullable(),
    sourceRow,
  })
  .refine((l) => l.to >= l.from, { message: 'Leave ends before it starts.' });

export const newHolidaySchema = z.object({
  date: isoDate,
  name: z.string(),
  half: z.boolean(),
  note: z.string().nullable(),
  sourceRow,
});

export const newWorkItemSchema = z
  .object({
    key,
    source: z.enum(WORK_ITEM_SOURCES),
    externalId: z.string().nullable(),
    url: z.string().nullable(),
    title: z.string().min(1),
    /** Free-text type from the source (`Task`, `User Story` …). */
    type: z.string(),
    /** The state exactly as written in the source; `''` when blank. */
    rawState: z.string(),
    stateCategory: z.enum(STATE_CATEGORIES),
    /** Both dates, or neither (backlog). */
    start: isoDate.nullable(),
    end: isoDate.nullable(),
    remainingDays: z.number().nonnegative().nullable(),
    estimateDays: z.number().nonnegative().nullable(),
    /** The parent work item (e.g. the User Story of an Azure DevOps Task), when the source names it. */
    parentTitle: z.string().nullable(),
    parentUrl: z.string().nullable(),
    notes: z.string().nullable(),
    sourceRow,
  })
  .refine(ordered, { message: 'Work item ends before it starts.' });

export const newAllocationSchema = z
  .object({
    personKey: key,
    workItemKey: key,
    /** Allocation % on the 0–100+ scale (50 = half time); null when the source has none. */
    pinnedPct: z.number().nonnegative().nullable(),
    start: isoDate.nullable(),
    end: isoDate.nullable(),
    sourceRow,
  })
  .refine(ordered, { message: 'Allocation ends before it starts.' });

export type NewPerson = z.infer<typeof newPersonSchema>;
export type NewLeave = z.infer<typeof newLeaveSchema>;
export type NewHoliday = z.infer<typeof newHolidaySchema>;
export type NewWorkItem = z.infer<typeof newWorkItemSchema>;
export type NewAllocation = z.infer<typeof newAllocationSchema>;

/**
 * Problem codes. The plan's six, plus (implementer's choice, lead to confirm):
 * `unknown_status` (Status / Approval Status / ADO state not recognised), `duplicate_person`,
 * `duplicate_allocation` (one allocation per person × item in the database) and `no_title`; for the
 * Azure DevOps CSV (Task 9) `no_id` and `duplicate_item` (the same ID twice; later rows are skipped).
 */
export const IMPORT_PROBLEM_CODES = [
  'unknown_person',
  'no_dates',
  'bad_dates',
  'duplicate_leave',
  'missing_role',
  'not_active_flag',
  'unknown_status',
  'duplicate_person',
  'duplicate_allocation',
  'no_title',
  'no_id',
  'duplicate_item',
] as const;
export type ImportProblemCode = (typeof IMPORT_PROBLEM_CODES)[number];

export const importProblemSchema = z.object({
  /** 1-based source row. */
  row: sourceRow,
  sheet: z.string(),
  code: z.enum(IMPORT_PROBLEM_CODES),
  /** Plain-language message for the preview; says what happened to the row. */
  message: z.string(),
  /** True when the row (or, for an assignment, its allocation) is left out of the import. */
  skipped: z.boolean(),
});
export type ImportProblem = z.infer<typeof importProblemSchema>;

export const importPreviewSchema = z.object({
  people: z.array(newPersonSchema),
  leaves: z.array(newLeaveSchema),
  holidays: z.array(newHolidaySchema),
  workItems: z.array(newWorkItemSchema),
  allocations: z.array(newAllocationSchema),
  problems: z.array(importProblemSchema),
});
export type ImportPreview = z.infer<typeof importPreviewSchema>;

export interface ParseTrackerOptions {
  /** Import the Assignments sheet as `excel` work items and allocations (design doc §8.2: optional). */
  includeAssignments: boolean;
}

/** Thrown when an import file is not the expected shape; the message is safe to show the user. */
export class ImportFormatError extends Error {
  override name = 'ImportFormatError';
}

/** Thrown when the file is not the Excel tracker's shape. */
export class TrackerFormatError extends ImportFormatError {
  override name = 'TrackerFormatError';
}
