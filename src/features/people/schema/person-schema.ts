import { z } from 'zod';

import { FULL_CAPACITY_PCT } from '@/lib/domain';

/** Input of the people actions; the Add person form (react-hook-form) uses `createPersonSchema` too. */
const MAX_NAME = 120;
const MAX_TEXT = 200;
const MAX_SKILLS = 30;

const name = z.string().trim().min(1, 'Enter a name').max(MAX_NAME);
const optionalText = z.string().trim().max(MAX_TEXT).nullable();
const skills = z.array(z.string().trim().min(1).max(MAX_NAME)).max(MAX_SKILLS);
const capacityPct = z.number().int().min(0).max(FULL_CAPACITY_PCT);

export const createPersonSchema = z.object({
  teamId: z.uuid().optional(),
  name,
  email: z.email().nullable().default(null),
  role: optionalText.default(null),
  skills: skills.default([]),
  capacityPct: capacityPct.default(FULL_CAPACITY_PCT),
  adoIdentity: optionalText.default(null),
});

export const updatePersonSchema = z.object({
  id: z.uuid(),
  name: name.optional(),
  email: z.email().nullable().optional(),
  role: optionalText.optional(),
  skills: skills.optional(),
  capacityPct: capacityPct.optional(),
  isActive: z.boolean().optional(),
  adoIdentity: optionalText.optional(),
});

export type CreatePersonInput = z.input<typeof createPersonSchema>;
export type UpdatePersonInput = z.input<typeof updatePersonSchema>;
