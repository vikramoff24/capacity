import { fetchView } from '@/lib/api-client';

import { settingsViewSchema } from '../schema/settings-view-schema';
import type { SettingsView } from '../types/settings-view';

/** `GET /api/v1/settings`, parsed with `settingsViewSchema`. */
export const fetchSettings = (teamId: string): Promise<SettingsView> =>
  fetchView('settings', { params: { team: teamId }, schema: settingsViewSchema });
