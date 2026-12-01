import type { ActionResult, ErrorCode } from './errors';

/**
 * Helpers around the server-action result. The types (`ActionResult`, `ErrorCode`) are defined once, in
 * `./errors`; this module only builds and unwraps results.
 */
export type { ActionResult, ErrorCode } from './errors';
export type ActionFailure = Extract<ActionResult<never>, { ok: false }>;

export const actionOk = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const actionFailure = (code: ErrorCode, message: string): ActionFailure => ({
  ok: false,
  code,
  message,
});

/** A failed action surfaced to react-query, so `useMutation` reaches its error state with the code and message. */
export class ActionError extends Error {
  readonly code: ErrorCode;

  constructor(failure: ActionFailure) {
    super(failure.message);
    this.name = 'ActionError';
    this.code = failure.code;
  }
}

/** The action's data, or an `ActionError` thrown for a mutation hook to catch. */
export function unwrapAction<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new ActionError(result);
  return result.data;
}
