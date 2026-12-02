import { describe, expect, it } from 'vitest';

import { RequestError } from '@/lib/errors';
import { makeQueryClient, shouldRetryQuery } from '@/lib/query-client';

describe('shouldRetryQuery', () => {
  it('retries a server error or a network failure once', () => {
    expect(shouldRetryQuery(0, new RequestError('UNEXPECTED', 'Boom'))).toBe(true);
    expect(shouldRetryQuery(0, new TypeError('Failed to fetch'))).toBe(true);
    expect(shouldRetryQuery(1, new RequestError('UNEXPECTED', 'Boom'))).toBe(false);
  });

  it('never retries a request the server refused', () => {
    expect(shouldRetryQuery(0, new RequestError('NOT_FOUND', 'Gone'))).toBe(false);
    expect(shouldRetryQuery(0, new RequestError('INVALID_INPUT', 'Bad'))).toBe(false);
  });

  it('is the app query client default', () => {
    expect(makeQueryClient().getDefaultOptions().queries?.retry).toBe(shouldRetryQuery);
  });
});
