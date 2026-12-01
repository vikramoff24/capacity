import { settingsParamsSchema, settingsViewSchema } from '@/features/settings';
import { loadSettingsView } from '@/server/view-loaders';
import { viewRoute } from '@/server/view-route';

/** `GET /api/v1/settings[?team=]`: team and user settings. */
export const GET = viewRoute({
  params: settingsParamsSchema,
  schema: settingsViewSchema,
  load: loadSettingsView,
});
