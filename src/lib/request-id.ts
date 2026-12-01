export const REQUEST_ID_HEADER = 'x-request-id';

const SAFE_REQUEST_ID = /^[\w-]{1,64}$/;

/** Keeps a well-formed incoming request id, otherwise makes a new one. */
export function resolveRequestId(incoming: string | null): string {
  return incoming && SAFE_REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
}
