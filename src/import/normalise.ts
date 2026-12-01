/** Text normalisation shared by the importers. */

/** Trims and collapses inner whitespace: "  Vishok   Kumar " → "Vishok Kumar". */
export const collapseSpaces = (text: string): string => text.trim().replace(/\s+/g, ' ');

/**
 * The import-local key for a name or title: trimmed, inner whitespace collapsed, lower-cased, so
 * "Aditya", "aditya " and "ADITYA" match (Review Focus 4).
 */
export const matchKey = (text: string): string => collapseSpaces(text).toLowerCase();
