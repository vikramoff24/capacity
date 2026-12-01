import { z } from 'zod';

import { importPreviewSchema } from '@/import/types';

/** Excel tracker (Task 8) or Azure DevOps query export (Task 9). */
export const IMPORT_KINDS = ['excel', 'azure_devops_csv'] as const;
export type ImportKind = (typeof IMPORT_KINDS)[number];

/** Uploads are size-limited and parsed on the server (docs/react-coding-standards.md § 9). */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const FILE_TOO_LARGE_MESSAGE = 'That file is larger than 5 MB.';

export const previewImportSchema = z.object({
  kind: z.enum(IMPORT_KINDS),
  file: z
    .instanceof(File, { message: 'Choose a file to import' })
    .refine((f) => f.size > 0, 'That file is empty.')
    .refine((f) => f.size <= MAX_IMPORT_BYTES, FILE_TOO_LARGE_MESSAGE),
  /** Excel only: also import the Assignments sheet as work items. */
  includeAssignments: z.boolean().default(false),
  /** Azure DevOps CSV only: the unit of Remaining Work / Original Estimate (ADO's default is hours). */
  effortUnit: z.enum(['hours', 'days']).default('hours'),
});

export const confirmImportSchema = z.object({ previewId: z.uuid() });

/** What `previewImport` returns: the parsed preview (with problems) and the id to confirm it with. */
export const importPreviewResultSchema = z.object({
  previewId: z.uuid(),
  kind: z.enum(IMPORT_KINDS),
  fileName: z.string(),
  preview: importPreviewSchema,
});

export const importCommitResultSchema = z.object({
  created: z.number().int().nonnegative(),
  updated: z.number().int().nonnegative(),
  markedMissing: z.number().int().nonnegative(),
});

export type ImportPreviewResult = z.infer<typeof importPreviewResultSchema>;
export type ImportCommitResult = z.infer<typeof importCommitResultSchema>;
export type ConfirmImportInput = z.input<typeof confirmImportSchema>;
