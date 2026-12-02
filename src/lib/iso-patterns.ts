/** `YYYY-MM-DD` and `YYYY-MM`. Kept free of zod so client URL parsers can use them without loading it. */
export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const ISO_MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
