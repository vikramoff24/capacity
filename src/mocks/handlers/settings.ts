import { settingsParamsSchema } from '@/features/settings/schema/settings-view-schema';
import { buildSettingsView } from '@/features/settings/utils/build-settings-view';

import { settingsDataFor } from './fixture';
import { viewHandler } from './view-handler';

/** `GET /api/v1/settings`. */
export const settingsHandler = viewHandler({
  path: 'settings',
  params: settingsParamsSchema,
  build: (data) => buildSettingsView(settingsDataFor(data)),
});
