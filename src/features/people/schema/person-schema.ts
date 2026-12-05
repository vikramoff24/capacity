import { z } from 'zod';

import { FULL_CAPACITY_PCT } from '@/lib/domain';

import type { PersonRow } from '../types/people-view';

/** Input of the people actions; the Add/Edit person dialog (react-hook-form) shares these rules. */
const MAX_NAME = 120;
const MAX_TEXT = 200;
const MAX_SKILLS = 30;

const name = z.string().trim().min(1, 'Enter a name').max(MAX_NAME);
const adoIdentity = z
  .string()
  .trim()
  .min(1, 'Enter an Azure DevOps email')
  .max(MAX_TEXT)
  .pipe(z.email('Enter a valid Azure DevOps email'));
const optionalText = z.string().trim().max(MAX_TEXT).nullable();
const skills = z.array(z.string().trim().min(1).max(MAX_NAME)).max(MAX_SKILLS);
const capacityPct = z.number().int().min(0).max(FULL_CAPACITY_PCT);

export const createPersonSchema = z.object({
  teamId: z.uuid().optional(),
  name,
  adoIdentity,
  email: z.email().nullable().default(null),
  role: optionalText.default(null),
  skills: skills.default([]),
  capacityPct: capacityPct.default(FULL_CAPACITY_PCT),
});

export const updatePersonSchema = z.object({
  id: z.uuid(),
  name: name.optional(),
  adoIdentity: adoIdentity.optional(),
  email: z.email().nullable().optional(),
  role: optionalText.optional(),
  skills: skills.optional(),
  capacityPct: capacityPct.optional(),
  isActive: z.boolean().optional(),
});

export type CreatePersonInput = z.input<typeof createPersonSchema>;
export type UpdatePersonInput = z.input<typeof updatePersonSchema>;

/**
 * The Add / Edit person form (react-hook-form): text fields as typed, so empty means "not given".
 * Skills are one comma-separated line.
 */
export const addPersonFormSchema = z.object({
  name,
  adoIdentity,
  email: z.union([z.literal(''), z.email('Enter a valid email address')]),
  role: z.string().trim().max(MAX_TEXT),
  skills: z.string().max(MAX_TEXT),
  capacityPct: z
    .number({ error: 'Enter a number from 0 to 100' })
    .int('Enter a whole number')
    .min(0, 'Enter a number from 0 to 100')
    .max(FULL_CAPACITY_PCT, 'Enter a number from 0 to 100'),
  isActive: z.boolean(),
});

/** Edit form for members without an Azure DevOps email yet (e.g. Excel import): email stays optional until entered. */
export const editPersonFormSchema = addPersonFormSchema.extend({
  adoIdentity: z.union([z.literal(''), adoIdentity]),
});

export const personFormSchema = (requireAdoIdentity: boolean) =>
  requireAdoIdentity ? addPersonFormSchema : editPersonFormSchema;

export type AddPersonFormValues = z.infer<typeof addPersonFormSchema>;

export const ADD_PERSON_DEFAULTS: AddPersonFormValues = {
  name: '',
  adoIdentity: '',
  email: '',
  role: '',
  skills: '',
  capacityPct: FULL_CAPACITY_PCT,
  isActive: true,
};

export function personFormDefaults(person: PersonRow): AddPersonFormValues {
  return {
    name: person.name,
    adoIdentity: person.adoIdentity ?? person.email ?? '',
    email: person.email ?? '',
    role: person.role ?? '',
    skills: person.skills.join(', '),
    capacityPct: person.capacityPct,
    isActive: person.isActive,
  };
}

export function toCreatePersonInput(values: AddPersonFormValues): CreatePersonInput {
  const skillList = values.skills
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    name: values.name.trim(),
    adoIdentity: values.adoIdentity.trim(),
    email: values.email === '' ? null : values.email,
    role: values.role.trim() === '' ? null : values.role.trim(),
    skills: skillList,
    capacityPct: values.capacityPct,
  };
}

export function toUpdatePersonInput(id: string, values: AddPersonFormValues): UpdatePersonInput {
  const { adoIdentity: trimmedAdo, ...rest } = toCreatePersonInput(values);
  return {
    id,
    ...rest,
    ...(trimmedAdo ? { adoIdentity: trimmedAdo } : {}),
    isActive: values.isActive,
  };
}
