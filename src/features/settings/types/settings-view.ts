import type { z } from 'zod';

import type { StateCategory } from '@/lib/domain';

import type { settingsParamsSchema, settingsViewSchema } from '../schema/settings-view-schema';

/** What `GET /api/v1/settings` returns (inferred from its zod schema). */
export type SettingsView = z.infer<typeof settingsViewSchema>;
export type SettingsParams = z.infer<typeof settingsParamsSchema>;
export type ConnectionView = NonNullable<SettingsView['connection']>;
export type SyncRunView = ConnectionView['recentRuns'][number];

/** What `buildSettingsView` needs: the stored settings, read by the route handler (or a fixture). */
export interface SettingsData {
  today: string;
  team: Omit<SettingsView['team'], 'peopleCount'>;
  peopleCount: number;
  holidayCalendar: SettingsView['holidayCalendar'];
  holidays: SettingsView['holidays'];
  /** The organisation's own mappings (overrides of the defaults). */
  stateMappings: { rawState: string; category: StateCategory }[];
  reduceMotion: boolean;
  /** The team's connection, already safe to show (no token), or `null`; absent means none. */
  connection?: ConnectionView | null;
}
