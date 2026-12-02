import { fetchView } from '@/lib/api-client';

import type { SettingsView } from '../types/settings-view';

/** `GET /api/v1/settings`, parsed with `settingsViewSchema` (loaded on the first client fetch, with zod). */
export async function fetchSettings(teamId: string): Promise<SettingsView> {
  const { settingsViewSchema } = await import('../schema/settings-view-schema');
  return fetchView('settings', { params: { team: teamId }, schema: settingsViewSchema });
}
