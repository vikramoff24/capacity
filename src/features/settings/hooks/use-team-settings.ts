'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { ALL_VIEWS, teamInput } from '@/lib/query-keys';

import { saveTeamSettings } from '../actions/team-settings-actions';
import type { SaveTeamSettingsInput } from '../schema/team-settings-schema';

/** Changes the team's name, working week, hours, skills or time zone; refreshes every view. */
export function useTeamSettings() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: SaveTeamSettingsInput) => saveTeamSettings({ ...input, ...teamInput(teamId) }),
    invalidates: ALL_VIEWS,
  });
}
