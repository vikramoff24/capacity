'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { type ActionResult, MESSAGES, RequestError } from '@/lib/errors';
import { queryKeys, type ViewName } from '@/lib/query-keys';

import { useTeamId } from './use-team-id';

export interface ActionMutationOptions<I, T> {
  /** The server action. It returns a result and never throws a rule break to the client. */
  action: (input: I) => Promise<ActionResult<T>>;
  /** The views whose numbers the action changes; their keys are invalidated on success. */
  invalidates: readonly ViewName[];
}

/**
 * `useMutation` around a server action: a failed result becomes a `RequestError` (code + message), shown
 * in a sonner toast; success invalidates every key of each view in `invalidates` for the current team.
 */
export function useActionMutation<I, T>({ action, invalidates }: ActionMutationOptions<I, T>) {
  const queryClient = useQueryClient();
  const teamId = useTeamId();
  return useMutation<T, RequestError, I>({
    mutationFn: async (input) => {
      const result = await action(input).catch(() => null);
      if (result === null) throw new RequestError('UNEXPECTED', MESSAGES.unexpected);
      if (!result.ok) throw new RequestError(result.code, result.message);
      return result.data;
    },
    onSuccess: () =>
      Promise.all(
        invalidates.map((view) => queryClient.invalidateQueries({ queryKey: queryKeys.scope(view, teamId) })),
      ),
    // sonner loads on the first error, so pages that only read never carry it in their first-load JS.
    onError: (error) => {
      void import('sonner').then(({ toast }) => toast.error(error.message));
    },
  });
}
