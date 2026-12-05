import { z } from 'zod';

import { isoDateSchema } from '@/lib/view-schemas';

import type { WorkItemRow } from '../types/work-items-view';
import type {
  CreateWorkItemInput,
  SaveWorkItemDetailsInput,
  SetAllocationInput,
  UpdateWorkItemInput,
} from './work-item-schema';

/**
 * The Details and Add work item forms (react-hook-form). Dates only for manual and Excel items; estimate,
 * notes and each assignee's share of the day for every item (they stay editable for Azure DevOps items).
 */
const MAX_TITLE = 300;
const MAX_DAYS = 9999;
const MAX_NOTES = 4000;
const MAX_SHARE_PCT = 200;

const optionalDate = z.union([z.literal(''), isoDateSchema]);
const endOnOrAfterStart = (v: { start: string; end: string }) =>
  v.start === '' || v.end === '' || v.end >= v.start;
const END_BEFORE_START_MSG = {
  message: 'The end must be on or after the start',
  path: ['end'],
};

const estimateField = z.number('Enter a number of days').min(0, 'Enter 0 or more').max(MAX_DAYS).nullable();
const shareField = z
  .number('Enter a percentage')
  .min(0, 'Enter 0 to 200')
  .max(MAX_SHARE_PCT, 'Enter 0 to 200')
  .nullable();

export const workItemFormSchema = z
  .object({
    start: optionalDate,
    end: optionalDate,
    estimateDays: estimateField,
    notes: z.string().max(MAX_NOTES),
    shares: z.array(z.object({ personId: z.string(), pinnedPct: shareField })),
  })
  .refine(endOnOrAfterStart, END_BEFORE_START_MSG);

export type WorkItemFormValues = z.infer<typeof workItemFormSchema>;

export const addWorkItemFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Enter a title').max(MAX_TITLE),
    personId: z.string(),
    start: optionalDate,
    end: optionalDate,
    estimateDays: estimateField,
    pinnedPct: shareField,
    notes: z.string().max(MAX_NOTES),
  })
  .refine(endOnOrAfterStart, END_BEFORE_START_MSG);

export type AddWorkItemFormValues = z.infer<typeof addWorkItemFormSchema>;

export const ADD_WORK_ITEM_DEFAULTS: AddWorkItemFormValues = {
  title: '',
  personId: '',
  start: '',
  end: '',
  estimateDays: null,
  pinnedPct: null,
  notes: '',
};

/** Number inputs: empty is `null`, anything else a number (NaN fails the schema with its message). */
export const emptyAsNull = (value: unknown): number | null =>
  value === '' || value === null || value === undefined ? null : Number(value);

export function workItemFormDefaults(row: WorkItemRow): WorkItemFormValues {
  return {
    start: row.start ?? '',
    end: row.end ?? '',
    estimateDays: row.estimateDays,
    notes: row.notes ?? '',
    shares: row.assignees.map((a) => ({ personId: a.personId, pinnedPct: a.pinnedPct })),
  };
}

export interface WorkItemChanges {
  /** `null` when nothing on the item changed. */
  item: UpdateWorkItemInput | null;
  allocations: SetAllocationInput[];
}

const orNull = (text: string): string | null => (text === '' ? null : text);

export function toCreateWorkItemInput(values: AddWorkItemFormValues): CreateWorkItemInput {
  return {
    title: values.title.trim(),
    start: orNull(values.start),
    end: orNull(values.end),
    estimateDays: values.estimateDays,
    notes: orNull(values.notes.trim()),
  };
}

/** Only what changed: Azure DevOps items never send dates (they are read-only there). */
export function workItemChanges(row: WorkItemRow, values: WorkItemFormValues): WorkItemChanges {
  const patch: UpdateWorkItemInput = { id: row.id };
  if (!row.isReadOnly && orNull(values.start) !== row.start) patch.start = orNull(values.start);
  if (!row.isReadOnly && orNull(values.end) !== row.end) patch.end = orNull(values.end);
  if (values.estimateDays !== row.estimateDays) patch.estimateDays = values.estimateDays;
  if (orNull(values.notes) !== row.notes) patch.notes = orNull(values.notes);
  const allocations = values.shares.flatMap((share) => {
    const before = row.assignees.find((a) => a.personId === share.personId);
    if (!before || before.pinnedPct === share.pinnedPct) return [];
    return [{ workItemId: row.id, personId: share.personId, pinnedPct: share.pinnedPct }];
  });
  return { item: Object.keys(patch).length > 1 ? patch : null, allocations };
}

/** One atomic payload for `saveWorkItemDetails`, or `null` when nothing changed. */
export function workItemDetailsPayload(
  row: WorkItemRow,
  values: WorkItemFormValues,
): SaveWorkItemDetailsInput | null {
  const { item, allocations } = workItemChanges(row, values);
  if (!item && allocations.length === 0) return null;
  return {
    ...(item ?? { id: row.id }),
    allocations: allocations.map(({ personId, pinnedPct }) => ({ personId, pinnedPct })),
  };
}
