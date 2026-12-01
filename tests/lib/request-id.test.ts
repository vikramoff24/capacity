import { describe, expect, it } from 'vitest';

import { resolveRequestId } from '@/lib/request-id';

describe('resolveRequestId', () => {
  it('keeps a well-formed incoming id', () => {
    expect(resolveRequestId('abc-123')).toBe('abc-123');
  });

  it('replaces a missing or unsafe id with a uuid', () => {
    expect(resolveRequestId(null)).toMatch(/^[0-9a-f-]{36}$/);
    expect(resolveRequestId('bad id\n')).toMatch(/^[0-9a-f-]{36}$/);
  });
});
