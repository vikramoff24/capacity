import { z } from 'zod';

import { FILE_TOO_LARGE_MESSAGE, IMPORT_KINDS, MAX_IMPORT_BYTES } from './import-schema';

/**
 * The Import form (react-hook-form). The file is checked here too, so a file over 5 MB is refused before it is
 * uploaded; the server checks it again (`previewImportSchema`).
 */
export const importFormSchema = z.object({
  kind: z.enum(IMPORT_KINDS),
  files: z
    .custom<FileList | null>(
      (value) => value === null || (typeof FileList !== 'undefined' && value instanceof FileList),
    )
    .refine((files) => (files?.length ?? 0) > 0, 'Choose a file to import')
    .refine((files) => (files?.[0]?.size ?? 0) <= MAX_IMPORT_BYTES, FILE_TOO_LARGE_MESSAGE)
    .refine((files) => (files?.[0]?.size ?? 1) > 0, 'That file is empty.'),
  includeAssignments: z.boolean(),
  effortUnit: z.enum(['hours', 'days']),
});

export type ImportFormValues = z.infer<typeof importFormSchema>;

/** The upload as the `previewImport` action reads it (multipart form fields). */
export function toUploadForm(values: ImportFormValues): FormData {
  const form = new FormData();
  form.set('kind', values.kind);
  const file = values.files?.[0];
  if (file) form.set('file', file);
  form.set('includeAssignments', String(values.includeAssignments));
  form.set('effortUnit', values.effortUnit);
  return form;
}
