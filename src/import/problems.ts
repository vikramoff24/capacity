/** Collects import problems for one sheet. */
import type { ImportProblem, ImportProblemCode } from './types';

export interface ProblemLog {
  readonly problems: ImportProblem[];
  /** A warning: the row is imported (perhaps changed, as the message says). */
  warn: (row: number, code: ImportProblemCode, message: string) => void;
  /** The row, or for an assignment its allocation, is left out. */
  skip: (row: number, code: ImportProblemCode, message: string) => void;
}

export function problemLog(sheet: string): ProblemLog {
  const problems: ImportProblem[] = [];
  return {
    problems,
    warn: (row, code, message) => problems.push({ row, sheet, code, message, skipped: false }),
    skip: (row, code, message) => problems.push({ row, sheet, code, message, skipped: true }),
  };
}
