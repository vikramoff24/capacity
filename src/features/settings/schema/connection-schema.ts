import { z } from 'zod';

import { DEFAULT_END_FIELD, DEFAULT_START_FIELD, EFFORT_UNITS } from '@/db/schema';

/** Inputs of the Azure DevOps connection form and actions (the form and the actions share these schemas). */

const MAX_NAME_LENGTH = 200;
const MAX_PATH_LENGTH = 400;
const MAX_TOKEN_LENGTH = 200;

const text = (max: number) => z.string().trim().min(1, 'Required').max(max);

/** `https://dev.azure.com/<organisation>`: https only, so the token never travels unencrypted. */
const organizationUrl = z
  .url({ protocol: /^https$/, message: 'Enter the https:// address of your Azure DevOps organisation' })
  .transform((url) => url.replace(/\/+$/, ''));

const token = text(MAX_TOKEN_LENGTH);
const tokenExpiresOn = z.iso.date('Enter the expiry date shown when you created the token');
const teamId = z.uuid();

export const testConnectionSchema = z.object({
  organizationUrl,
  project: text(MAX_NAME_LENGTH),
  areaPath: text(MAX_PATH_LENGTH),
  token,
});

export const saveConnectionSchema = testConnectionSchema.extend({
  teamId,
  tokenExpiresOn,
  effortUnit: z.enum(EFFORT_UNITS).default('hours'),
  startField: text(MAX_NAME_LENGTH).default(DEFAULT_START_FIELD),
  endField: text(MAX_NAME_LENGTH).default(DEFAULT_END_FIELD),
  useIterationDates: z.boolean().default(true),
});

export const replaceTokenSchema = z.object({ teamId, token, tokenExpiresOn });

export const disconnectSchema = z.object({ teamId });

export type TestConnectionInput = z.input<typeof testConnectionSchema>;
export type SaveConnectionInput = z.input<typeof saveConnectionSchema>;
export type ReplaceTokenInput = z.input<typeof replaceTokenSchema>;
export type DisconnectInput = z.input<typeof disconnectSchema>;
