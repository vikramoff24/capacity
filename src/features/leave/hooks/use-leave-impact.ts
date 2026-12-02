'use client';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { RequestError } from '@/lib/errors';
import { type LeaveDraftKey, queryKeys, teamInput } from '@/lib/query-keys';

import { previewLeaveImpact } from '../actions/leave-actions';
import type { LeaveImpact } from '../types/leave-view';

/** What the Add leave draft would affect (read through a server action); idle while `draft` is `null`. */
export function useLeaveImpact(draft: LeaveDraftKey | null) {
  const teamId = useTeamId();
  return useQuery<LeaveImpact, RequestError>({
    queryKey: queryKeys.leaveImpact(teamId, draft),
    enabled: draft !== null,
    queryFn: async () => {
      if (draft === null) throw new RequestError('INVALID_INPUT', 'Choose a person and dates.');
      const result = await previewLeaveImpact({ ...draft, ...teamInput(teamId) });
      if (!result.ok) throw new RequestError(result.code, result.message);
      return result.data;
    },
  });
}
