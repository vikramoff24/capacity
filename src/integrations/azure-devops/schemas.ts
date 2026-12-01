import { z } from 'zod';

/** zod schemas for every Azure DevOps response the client reads; any other shape is a `BAD_RESPONSE`. */

export const connectionDataSchema = z.object({
  authenticatedUser: z.object({
    providerDisplayName: z.string(),
    properties: z.object({ Account: z.object({ $value: z.string() }).optional() }).optional(),
  }),
});

export const wiqlResponseSchema = z.object({
  workItems: z.array(z.object({ id: z.number().int() })),
});

export const workItemSchema = z.object({
  id: z.number().int(),
  rev: z.number().int(),
  fields: z.record(z.string(), z.unknown()),
  url: z.string().optional(),
});

/** With `errorPolicy: 'omit'`, a deleted or unreadable id comes back as `null`. */
export const workItemsBatchSchema = z.object({
  value: z.array(workItemSchema.nullable()),
});

export const iterationNodeSchema = z.object({
  attributes: z.object({ startDate: z.string().optional(), finishDate: z.string().optional() }).optional(),
});
