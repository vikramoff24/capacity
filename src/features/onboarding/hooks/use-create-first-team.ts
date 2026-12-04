'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { notify } from '@/lib/notify';

import { createFirstTeam, type CreateFirstTeamResult } from '../actions/create-team-action';
import { ONBOARDING_COPY } from '../constants/onboarding-copy';
import type { CreateFirstTeamInput } from '../schema/onboarding-schema';

export type FirstTeamDestination = '/' | '/settings/import';

/** Creates the organisation's first team, clears stale client queries and navigates into the app. */
export function useCreateFirstTeam() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const mutation = useActionMutation({
    action: createFirstTeam,
    invalidates: [],
  });

  const submitTeam = async (
    input: CreateFirstTeamInput,
    destination: FirstTeamDestination = '/',
  ): Promise<CreateFirstTeamResult | null> => {
    const result = await mutation.mutateAsync(input).catch(() => null);
    if (!result) return null;
    queryClient.clear();
    void notify.success(ONBOARDING_COPY.created);
    router.push(destination);
    router.refresh();
    return result;
  };

  return {
    ...mutation,
    submitTeam,
  };
}
