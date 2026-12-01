'use server';

import { resolveTeam } from '@/db/load-input';
import { parseTrackerWorkbook } from '@/import/excel';
import { type ImportPreview, TrackerFormatError } from '@/import/types';
import { type ActionResult, AppError, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  type ConfirmImportInput,
  confirmImportSchema,
  type ImportCommitResult,
  type ImportKind,
  type ImportPreviewResult,
  previewImportSchema,
} from '../schema/import-schema';
import { findPreview, savePreview } from '../utils/preview-store';

const NOT_READY_MESSAGE = 'Importing an Azure DevOps CSV is not available yet.';
const COMMIT_NOT_READY_MESSAGE = 'Confirming an import is not available yet.';

async function parseFile({
  kind,
  file,
  includeAssignments,
}: {
  kind: ImportKind;
  file: File;
  includeAssignments: boolean;
}): Promise<ImportPreview> {
  switch (kind) {
    case 'excel':
      try {
        return await parseTrackerWorkbook(await file.arrayBuffer(), { includeAssignments });
      } catch (error) {
        if (error instanceof TrackerFormatError) throw new AppError('INVALID_INPUT', error.message);
        throw error;
      }
    case 'azure_devops_csv':
      // TODO(CAP-9): call parseAdoCsv(await file.text(), { timezone, effortUnit, hoursPerDay, stateMap }) once Task 9 lands.
      throw new AppError('UNEXPECTED', NOT_READY_MESSAGE);
  }
}

/** The fields of the upload form, as `previewImportSchema` reads them. */
function formFields(form: FormData) {
  return {
    kind: form.get('kind'),
    file: form.get('file'),
    includeAssignments: form.get('includeAssignments') === 'true',
  };
}

/**
 * Parses an uploaded file (form fields `file`, `kind`, `includeAssignments`) into a preview with problems,
 * without writing anything. Files over 5 MB are refused. Keep the returned `previewId` for `confirmImport`.
 */
export async function previewImport(form: FormData): Promise<ActionResult<ImportPreviewResult>> {
  return runAction(
    previewImportSchema,
    formFields(form),
    async ({ db, orgId }, { kind, file, includeAssignments }) => {
      const team = await resolveTeam(db, orgId);
      const preview = await parseFile({ kind, file, includeAssignments });
      const previewId = savePreview({ orgId, teamId: team.id, kind, preview });
      return { previewId, kind, fileName: file.name, preview };
    },
  );
}

/** Writes a previewed import (idempotent by external id); `NOT_FOUND` for an unknown or expired preview. */
export async function confirmImport(input: ConfirmImportInput): Promise<ActionResult<ImportCommitResult>> {
  return runAction(confirmImportSchema, input, async ({ orgId }, { previewId }) => {
    const stored = findPreview(orgId, previewId);
    if (!stored) throw notFound('Import preview');
    // TODO(CAP-9): `const result = await commitImport(db, orgId, stored.teamId, stored.preview)` (Task 9),
    // then dropPreview(orgId, previewId), log 'import.committed' with the counts, and return the result.
    throw new AppError('UNEXPECTED', COMMIT_NOT_READY_MESSAGE);
  });
}
