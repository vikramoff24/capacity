'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, teamInput } from '@/lib/query-keys';

import { createPerson, updatePerson } from '../actions/people-actions';
import type { CreatePersonInput } from '../schema/person-schema';

/** Adds a person; every view lists people, so all are refreshed. */
export function useCreatePerson() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: CreatePersonInput) => createPerson({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}

/** Changes a person (name, capacity, active …); every view shows people, so all are refreshed. */
export function useUpdatePerson() {
  return useActionMutation({ action: updatePerson, invalidates: ALL_VIEWS });
}
