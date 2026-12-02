import type { z } from 'zod';

import { updateTeamSettingsSchema } from './settings-schema';

/** The Team card (react-hook-form): working week, hours per day and skills; saved on every change. */
export const teamSettingsFormSchema = updateTeamSettingsSchema.pick({
  workingWeekdays: true,
  hoursPerDay: true,
  skills: true,
});

export type TeamSettingsFormValues = z.infer<typeof teamSettingsFormSchema>;
