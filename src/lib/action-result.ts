/**
 * What every server action returns (engineering standards § 1): the data, or a stable `code` and a `message`
 * that is safe to show. Actions never throw to the client.
 */
export type ActionResult<T> = { ok: true; data: T } | { ok: false; code: string; message: string };
export type ActionFailure = Extract<ActionResult<never>, { ok: false }>;

export const actionOk = <T>(data: T): ActionResult<T> => ({ ok: true, data });
export const actionFailure = (code: string, message: string): ActionFailure => ({ ok: false, code, message });

/** A failed action surfaced to react-query, so `useMutation` reaches its error state with the code and message. */
export class ActionError extends Error {
  readonly code: string;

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
