import { afterEach, describe, expect, it, vi } from 'vitest';

import { createLogger, redact, REDACTED } from '@/lib/logger';

const lastLine = (spy: { mock: { calls: unknown[][] } }) => JSON.parse(String(spy.mock.calls.at(-1)?.[0]));

describe('logger', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('writes one JSON line with level, msg, time and bound fields', () => {
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    createLogger({ requestId: 'req-1' }).child({ orgId: 'org-1' }).info('sync finished', { count: 3 });
    expect(lastLine(spy)).toMatchObject({
      level: 'info',
      msg: 'sync finished',
      requestId: 'req-1',
      orgId: 'org-1',
      count: 3,
    });
    expect(lastLine(spy).time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it('redacts secret-looking keys at any depth', () => {
    expect(redact({ accessToken: 'x', nested: { password: 'y', Authorization: 'z', ok: 1 } })).toEqual({
      accessToken: REDACTED,
      nested: { password: REDACTED, Authorization: REDACTED, ok: 1 },
    });
  });

  it('sends errors to console.error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    createLogger().error('failed', { clientSecret: 's' });
    expect(lastLine(spy)).toMatchObject({ level: 'error', clientSecret: REDACTED });
  });

  it('drops debug lines in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    const spy = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    createLogger().debug('noisy');
    expect(spy).not.toHaveBeenCalled();
  });
});
