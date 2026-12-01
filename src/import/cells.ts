/** Reading exceljs cell values as plain scalars and text. */
import type { CellValue } from 'exceljs';

import { collapseSpaces } from './normalise';

/** A cell's value with formulas, hyperlinks and rich text resolved. */
export type Scalar = string | number | boolean | Date | null;

export function cellScalar(value: CellValue): Scalar {
  if (value === null || value === undefined) return null;
  if (typeof value !== 'object' || value instanceof Date) return value;
  if ('richText' in value) return value.richText.map((r) => r.text).join('');
  if ('hyperlink' in value) return value.text;
  if ('result' in value) return cellScalar(value.result ?? null);
  return null;
}

/** The hyperlink target of a cell, if it has one. */
export function cellLink(value: CellValue): string | null {
  return typeof value === 'object' && value !== null && 'hyperlink' in value ? value.hyperlink : null;
}

/** A scalar as trimmed, whitespace-collapsed text; null when blank. */
export function scalarText(value: Scalar): string | null {
  if (value === null) return null;
  const text = collapseSpaces(value instanceof Date ? value.toISOString() : String(value));
  return text === '' ? null : text;
}
