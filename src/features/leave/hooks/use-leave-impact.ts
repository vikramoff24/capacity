'use client';

import { useEffect, useState } from 'react';

import { useQuery } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { RequestError } from '@/lib/errors';
import { isIsoCalendarDate } from '@/lib/iso-dates';
import { type LeaveDraftKey, queryKeys, teamInput } from '@/lib/query-keys';

import { previewLeaveImpact } from '../actions/leave-actions';
import type { LeaveImpact } from '../types/leave-view';

const IMPACT_DEBOUNCE_MS = 300;

function isDraftValid(draft: LeaveDraftKey | null): draft is LeaveDraftKey {
  if (draft === null || draft.personId.trim() === '') return false;
  if (!isIsoCalendarDate(draft.from) || !isIsoCalendarDate(draft.to)) return false;
  return draft.to >= draft.from;
}

/**
 * What the Add leave draft would affect (read through a server action); debounced by 300 ms and idle when
 * the draft is missing, the team has no people (`personId === ''`) or `to < from`.
 */
export function useLeaveImpact(draft: LeaveDraftKey | null) {
  const teamId = useTeamId();
  const valid = isDraftValid(draft);
  const personId = valid ? draft.personId : '';
  const from = valid ? draft.from : '';
  const to = valid ? draft.to : '';
  const halfLast = valid ? draft.halfLast : false;
  const status = valid ? draft.status : 'approved';
  const [debounced, setDebounced] = useState<LeaveDraftKey | null>(null);

  useEffect(() => {
    if (!personId) return;
    const timer = setTimeout(() => {
      setDebounced({ personId, from, to, halfLast, status });
    }, IMPACT_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [personId, from, to, halfLast, status]);

  const activeDraft = valid ? debounced : null;

  return useQuery<LeaveImpact, RequestError>({
    queryKey: queryKeys.leaveImpact(teamId, activeDraft),
    enabled: activeDraft !== null,
    queryFn: async () => {
      if (activeDraft === null) throw new RequestError('INVALID_INPUT', 'Choose a person and dates.');
      const result = await previewLeaveImpact({ ...activeDraft, ...teamInput(teamId) });
      if (!result.ok) throw new RequestError(result.code, result.message);
      return result.data;
    },
  });
}
