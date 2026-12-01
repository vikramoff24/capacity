/** Shared helpers for the Excel import tests: build a tracker workbook and parse it. */
import { parseTrackerWorkbook } from '@/import/excel';
import type { ImportPreview, ImportProblemCode } from '@/import/types';

import { makeTracker, type TrackerSpec } from './make-tracker';

export const ADO_URL = 'https://dev.azure.com/acme/claims/_workitems/edit/97810';

export const parseTracker = async (spec: TrackerSpec, includeAssignments = true): Promise<ImportPreview> =>
  parseTrackerWorkbook(await makeTracker(spec), { includeAssignments });

export const problemCodes = (p: ImportPreview): ImportProblemCode[] => p.problems.map((x) => x.code);
