/**
 * Reads one tracker sheet: headers in row 3, data from row 4 (design doc §1). Columns are found by
 * header name (trimmed, case-insensitive), so extra or reordered columns are fine. Fully blank rows are
 * skipped. A missing sheet or required column throws a `TrackerFormatError`.
 */
import type { Cell, Workbook, Worksheet } from 'exceljs';

import { cellLink, cellScalar, type Scalar, scalarText } from './cells';
import { matchKey } from './normalise';
import { TrackerFormatError } from './types';

export const HEADER_ROW = 3;

export interface SheetRow {
  /** 1-based sheet row. */
  row: number;
  value: (header: string) => Scalar;
  text: (header: string) => string | null;
  link: (header: string) => string | null;
  numFmt: (header: string) => string | undefined;
}

function findSheet(wb: Workbook, name: string): Worksheet {
  const sheet = wb.worksheets.find((ws) => matchKey(ws.name) === matchKey(name));
  if (!sheet) throw new TrackerFormatError(`The workbook has no "${name}" sheet.`);
  return sheet;
}

function headerColumns(ws: Worksheet, required: readonly string[]): Map<string, number> {
  const columns = new Map<string, number>();
  ws.getRow(HEADER_ROW).eachCell((cell, col) => {
    const text = scalarText(cellScalar(cell.value));
    if (text !== null) columns.set(matchKey(text), col);
  });
  const missing = required.find((h) => !columns.has(matchKey(h)));
  if (missing !== undefined) {
    throw new TrackerFormatError(`The "${ws.name}" sheet has no "${missing}" column in row ${HEADER_ROW}.`);
  }
  return columns;
}

function rowReader(ws: Worksheet, columns: Map<string, number>, row: number): SheetRow {
  const cell = (header: string): Cell | null => {
    const col = columns.get(matchKey(header));
    return col === undefined ? null : ws.getCell(row, col);
  };
  const value = (header: string): Scalar => cellScalar(cell(header)?.value ?? null);
  return {
    row,
    value,
    text: (header) => scalarText(value(header)),
    link: (header) => cellLink(cell(header)?.value ?? null),
    numFmt: (header) => cell(header)?.numFmt,
  };
}

/** The data rows of `name`, which must have every `required` header in row 3. */
export function readSheet(wb: Workbook, name: string, required: readonly string[]): SheetRow[] {
  const ws = findSheet(wb, name);
  const columns = headerColumns(ws, required);
  const rows: SheetRow[] = [];
  for (let r = HEADER_ROW + 1; r <= ws.rowCount; r += 1) {
    const reader = rowReader(ws, columns, r);
    const blank = [...columns.values()].every(
      (col) => scalarText(cellScalar(ws.getCell(r, col).value)) === null,
    );
    if (!blank) rows.push(reader);
  }
  return rows;
}
