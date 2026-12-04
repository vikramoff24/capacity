import type { z } from 'zod';

import { replaceTokenSchema, saveConnectionSchema } from './connection-schema';

/** The Azure DevOps setup form (react-hook-form); the team and the defaults are added on save. */
export const connectionFormSchema = saveConnectionSchema.pick({
  organizationUrl: true,
  project: true,
  startField: true,
  endField: true,
  token: true,
  tokenExpiresOn: true,
});

/** The Replace token form: the new token and its expiry date. */
export const replaceTokenFormSchema = replaceTokenSchema.pick({ token: true, tokenExpiresOn: true });

export type ConnectionFormInput = z.input<typeof connectionFormSchema>;
export type ConnectionFormValues = z.output<typeof connectionFormSchema>;
export type ReplaceTokenFormValues = z.infer<typeof replaceTokenFormSchema>;
