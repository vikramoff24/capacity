'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, LOAD_VIEWS, teamInput, type ViewName } from '@/lib/query-keys';

import {
  createHoliday,
  createLeave,
  deleteHoliday,
  deleteLeave,
  updateHoliday,
  updateLeave,
  updateLeaveStatus,
} from '../actions/leave-actions';
import type { CreateHolidayInput, DeleteHolidayInput, UpdateHolidayInput } from '../schema/leave-schema';

/** Leave changes availability (every load view) and the Leave screen itself. */
const LEAVE_VIEWS: readonly ViewName[] = [...LOAD_VIEWS, 'leave'];

/** Records leave. */
export function useCreateLeave() {
  return useActionMutation({ action: createLeave, invalidates: LEAVE_VIEWS });
}

/** Changes a leave record (dates, status …). */
export function useUpdateLeave() {
  return useActionMutation({ action: updateLeave, invalidates: LEAVE_VIEWS });
}

/** Approves or rejects a leave record. */
export function useUpdateLeaveStatus() {
  return useActionMutation({ action: updateLeaveStatus, invalidates: LEAVE_VIEWS });
}

/** Removes a leave record. */
export function useDeleteLeave() {
  return useActionMutation({ action: deleteLeave, invalidates: LEAVE_VIEWS });
}

/** Adds a holiday; it changes working days everywhere, Settings included. */
export function useCreateHoliday() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: CreateHolidayInput) => createHoliday({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}

/** Updates a holiday on the team's calendar. */
export function useUpdateHoliday() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: UpdateHolidayInput) => updateHoliday({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}

/** Removes a holiday from the team's calendar. */
export function useDeleteHoliday() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: DeleteHolidayInput) => deleteHoliday({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}
