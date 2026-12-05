'use server';

import { eq } from 'drizzle-orm';

import type { Database } from '@/db/client';
import { resolveTeam, type TeamRow } from '@/db/load-input';
import { people, stateMappings } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { parseAdoCsv } from '@/import/ado-csv';
import { commitImport } from '@/import/commit';
import { parseTrackerWorkbook } from '@/import/excel';
import { ImportFormatError, type ImportPreview } from '@/import/types';
import { DEFAULT_STATE_MAP, type StateCategory } from '@/lib/domain';
import { type ActionResult, AppError, notFound } from '@/lib/errors';
import { runAction } from '@/server/run-action';

import {
  type ConfirmImportInput,
  confirmImportSchema,
  type ImportCommitResult,
  type ImportPreviewResult,
  previewImportSchema,
} from '../schema/import-schema';
import { dropPreview, findPreview, savePreview } from '../utils/preview-store';

type Upload = ReturnType<typeof previewImportSchema.parse>;

interface ParseContext {
  db: Database;
  orgId: string;
  team: TeamRow;
}

/** The organisation's state map: the defaults with its own mappings on top. */
async function stateMapOf({ db, orgId }: ParseContext): Promise<Record<string, StateCategory>> {
  const own = await scoped(orgId, db).select(stateMappings);
  return { ...DEFAULT_STATE_MAP, ...Object.fromEntries(own.map((m) => [m.rawState, m.category])) };
}

/** An Azure DevOps query export, with the team's time zone, hours, people and state map. */
async function parseCsv(ctx: ParseContext, upload: Upload): Promise<ImportPreview> {
  const [stateMap, members] = await Promise.all([
    stateMapOf(ctx),
    scoped(ctx.orgId, ctx.db).select(people, eq(people.teamId, ctx.team.id)),
  ]);
  return parseAdoCsv(await upload.file.text(), {
    timezone: ctx.team.timezone,
    effortUnit: upload.effortUnit,
    hoursPerDay: ctx.team.hoursPerDay,
    stateMap,
    people: members.map((p) => ({ name: p.name, email: p.email, adoIdentity: p.adoIdentity })),
  });
}

async function parseFile(ctx: ParseContext, upload: Upload): Promise<ImportPreview> {
  try {
    switch (upload.kind) {
      case 'excel':
        return await parseTrackerWorkbook(await upload.file.arrayBuffer(), {
          includeAssignments: upload.includeAssignments,
        });
      case 'azure_devops_csv':
        return await parseCsv(ctx, upload);
    }
  } catch (error) {
    if (error instanceof ImportFormatError) throw new AppError('INVALID_INPUT', error.message);
    throw error;
  }
}

/** The fields of the upload form, as `previewImportSchema` reads them. */
function formFields(form: FormData) {
  return {
    kind: form.get('kind'),
    file: form.get('file'),
    includeAssignments: form.get('includeAssignments') === 'true',
    effortUnit: form.get('effortUnit') ?? undefined,
  };
}

/**
 * Parses an uploaded file (form fields `file`, `kind`, `includeAssignments`, `effortUnit`) into a preview
 * with problems, without writing anything. Files over 5 MB are refused. Keep the returned `previewId`
 * for `confirmImport`.
 */
export async function previewImport(form: FormData): Promise<ActionResult<ImportPreviewResult>> {
  return runAction(previewImportSchema, formFields(form), async ({ db, orgId }, upload) => {
    const team = await resolveTeam(db, orgId);
    const preview = await parseFile({ db, orgId, team }, upload);
    const previewId = savePreview({ orgId, teamId: team.id, kind: upload.kind, preview });
    return { previewId, kind: upload.kind, fileName: upload.file.name, preview };
  });
}

/**
 * Writes a previewed import in one transaction (idempotent by external id; items of the same source the
 * file lacks are flagged missing, never deleted). `NOT_FOUND` for an unknown, expired or used preview.
 */
export async function confirmImport(input: ConfirmImportInput): Promise<ActionResult<ImportCommitResult>> {
  return runAction(confirmImportSchema, input, async ({ db, orgId, log }, { previewId }) => {
    const stored = findPreview(orgId, previewId);
    if (!stored) throw notFound('Import preview');
    const result = await commitImport(
      db,
      { orgId, teamId: stored.teamId, markMissing: stored.kind !== 'azure_devops_csv' },
      stored.preview,
    );
    dropPreview(orgId, previewId);
    log.info('import.committed', { kind: stored.kind, ...result });
    return result;
  });
}
