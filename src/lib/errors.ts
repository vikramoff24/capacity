/**
 * Error codes and result shapes shared by route handlers, server actions and the browser
 * (engineering standards § 1). `code` is stable and chooses UI copy; `message` is safe to show a user.
 */
export const ERROR_CODES = [
  'INVALID_INPUT',
  'UNAUTHORIZED',
  'END_BEFORE_START',
  'NOT_FOUND',
  'FORBIDDEN',
  'CONFLICT',
  'UNEXPECTED',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

/** HTTP status for each code in a route handler's error response. */
export const HTTP_STATUS: Readonly<Record<ErrorCode, number>> = {
  INVALID_INPUT: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  END_BEFORE_START: 422,
  UNEXPECTED: 500,
};

export const MESSAGES = {
  endBeforeStart: 'End date must be on or after start date',
  unexpected: 'Something went wrong. Try again in a moment.',
  invalidInput: 'Some of the details are not valid. Check them and try again.',
} as const;

/** What a server action returns: it never throws to the client. */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; code: ErrorCode; message: string };

/** The body of a route handler's error response. */
export interface ApiErrorBody {
  error: { code: ErrorCode; message: string };
}

/** A rule broken on the server; turned into an action result or an error response at the boundary. */
export class AppError extends Error {
  override name = 'AppError';

  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

/** Thrown in the browser when a request or action fails; carries the server's code and message. */
export class RequestError extends Error {
  override name = 'RequestError';

  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const ok = <T>(data: T): ActionResult<T> => ({ ok: true, data });

export const fail = (code: ErrorCode, message: string): ActionResult<never> => ({ ok: false, code, message });

/** `NOT_FOUND` with a message naming what was missing ("Person not found."). */
export const notFound = (what: string): AppError => new AppError('NOT_FOUND', `${what} not found.`);
