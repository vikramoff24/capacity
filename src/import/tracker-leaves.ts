/**
 * Leaves sheet → leave. A Leave Type containing "half" is a half day on the last day (the canvas Add
 * leave form's "Half day on the last day"). Rows for unknown people, without both dates, or with
 * unreadable or reversed dates are skipped and reported. An identical second row (same person, from,
 * to and type) is skipped as `duplicate_leave`.
 */
import { readDate, readRange } from './dates';
import { matchKey } from './normalise';
import { type ProblemLog, problemLog } from './problems';
import type { SheetRow } from './sheet';
import { trackerLeaveStatus, UNKNOWN_LEAVE_STATUS } from './status-map';
import { HALF_DAY_TEXT } from './tracker-holidays';
import type { ImportProblem, NewLeave } from './types';

export const LEAVES = {
  sheet: 'Leaves',
  person: 'Developer',
  from: 'Leave From',
  to: 'Leave To',
  type: 'Leave Type',
  status: 'Approval Status',
  notes: 'Reason / Notes',
} as const;
export const LEAVES_REQUIRED = [LEAVES.person, LEAVES.from, LEAVES.to];

const DEFAULT_LEAVE_TYPE = 'Other';

function leaveStatus(r: SheetRow, log: ProblemLog): NewLeave['status'] {
  const raw = r.text(LEAVES.status);
  const status = trackerLeaveStatus(raw ?? '');
  if (status !== null) return status;
  const what =
    raw === null ? 'No Approval Status' : `Approval Status "${raw}" is not Approved, Pending or Rejected`;
  log.warn(r.row, 'unknown_status', `${what}; imported as Pending.`);
  return UNKNOWN_LEAVE_STATUS;
}

function readLeave(r: SheetRow, people: ReadonlySet<string>, log: ProblemLog): NewLeave | null {
  const name = r.text(LEAVES.person);
  if (name === null || !people.has(matchKey(name))) {
    const who = name === null ? 'This row has no developer' : `"${name}" is not in Resources`;
    log.skip(r.row, 'unknown_person', `${who}; this leave is skipped.`);
    return null;
  }
  const range = readRange(readDate(r.value(LEAVES.from)), readDate(r.value(LEAVES.to)));
  if (range.kind !== 'range') {
    const why =
      range.kind === 'no_dates'
        ? 'is missing a From or To date'
        : 'has dates that are unreadable or out of order';
    log.skip(r.row, range.kind, `Leave for ${name} ${why}; it is skipped.`);
    return null;
  }
  const type = r.text(LEAVES.type) ?? DEFAULT_LEAVE_TYPE;
  return {
    personKey: matchKey(name),
    from: range.start,
    to: range.end,
    halfFirst: false,
    halfLast: HALF_DAY_TEXT.test(type),
    type,
    status: leaveStatus(r, log),
    note: r.text(LEAVES.notes),
    sourceRow: r.row,
  };
}

export function parseLeaves(
  rows: SheetRow[],
  people: ReadonlySet<string>,
): { leaves: NewLeave[]; problems: ImportProblem[] } {
  const log = problemLog(LEAVES.sheet);
  const kept = new Map<string, NewLeave>();
  for (const r of rows) {
    const leave = readLeave(r, people, log);
    if (leave === null) continue;
    const key = [leave.personKey, leave.from, leave.to, matchKey(leave.type)].join('|');
    const first = kept.get(key);
    if (first)
      log.skip(r.row, 'duplicate_leave', `Same leave as row ${first.sourceRow}; this copy is skipped.`);
    else kept.set(key, leave);
  }
  return { leaves: [...kept.values()], problems: log.problems };
}
