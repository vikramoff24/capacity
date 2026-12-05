'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, teamInput } from '@/lib/query-keys';

import {
  addStateMapping,
  setStateMapping,
  setUserSettings,
  updateTeamSettings,
} from '../actions/settings-actions';
import type { UpdateTeamSettingsInput } from '../schema/settings-schema';

/** Changes the working week, hours, skills or time zone; working days change every figure. */
export function useUpdateTeamSettings() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: UpdateTeamSettingsInput) => updateTeamSettings({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}

/** Maps a raw state to a category; it applies to the next import or sync, so only Settings changes now. */
export function useSetStateMapping() {
  return useActionMutation({ action: setStateMapping, invalidates: ['settings'] });
}

/** Adds a custom Azure DevOps state mapping for this organisation. */
export function useAddStateMapping() {
  return useActionMutation({ action: addStateMapping, invalidates: ['settings'] });
}

/** Saves Reduce motion for the signed-in user. */
export function useSetUserSettings() {
  return useActionMutation({ action: setUserSettings, invalidates: ['settings'] });
}
