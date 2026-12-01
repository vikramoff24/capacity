/**
 * The tracker's free-text Status and Approval Status → app values. Matching is trimmed and
 * case-insensitive. Unrecognised values return null; the caller applies the conservative default
 * (`in_progress`, which counts toward load; `pending` leave, which is shown as tentative) and reports it.
 */
import type { LeaveStatus, StateCategory } from '@/lib/domain';

import { matchKey } from './normalise';

export const UNKNOWN_STATE_CATEGORY: StateCategory = 'in_progress';
export const UNKNOWN_LEAVE_STATUS: LeaveStatus = 'pending';

const STATES = new Map<string, StateCategory>([
  ...['not started', 'new', 'to do', 'todo', 'planned', 'yet to start', 'on hold'].map(
    (s): [string, StateCategory] => [s, 'not_started'],
  ),
  ...['in progress', 'active', 'ongoing', 'in review', 'testing', 'in qa', 'wip'].map(
    (s): [string, StateCategory] => [s, 'in_progress'],
  ),
  ...['completed', 'complete', 'done', 'closed', 'resolved'].map((s): [string, StateCategory] => [s, 'done']),
  ...['cancelled', 'canceled', 'removed', 'dropped'].map((s): [string, StateCategory] => [s, 'removed']),
]);

const APPROVALS = new Map<string, LeaveStatus>([
  ...['approved', 'approve', 'yes'].map((s): [string, LeaveStatus] => [s, 'approved']),
  ...['pending', 'awaiting approval', 'requested'].map((s): [string, LeaveStatus] => [s, 'pending']),
  ...['rejected', 'declined', 'not approved', 'cancelled', 'canceled'].map((s): [string, LeaveStatus] => [
    s,
    'rejected',
  ]),
]);

export const trackerStateCategory = (raw: string): StateCategory | null => STATES.get(matchKey(raw)) ?? null;

export const trackerLeaveStatus = (raw: string): LeaveStatus | null => APPROVALS.get(matchKey(raw)) ?? null;
