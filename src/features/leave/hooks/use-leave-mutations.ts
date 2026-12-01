'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, LOAD_VIEWS, teamInput, type ViewName } from '@/lib/query-keys';

import { createHoliday, createLeave, updateLeave } from '../actions/leave-actions';
import type { CreateHolidayInput } from '../schema/leave-schema';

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

/** Adds a holiday; it changes working days everywhere, Settings included. */
export function useCreateHoliday() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: CreateHolidayInput) => createHoliday({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}
