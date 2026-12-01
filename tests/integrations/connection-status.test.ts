import { describe, expect, it } from 'vitest';

import { connectionStatus } from '@/integrations/azure-devops/connection-status';
import { TOKEN_EXPIRY_WARNING_DAYS } from '@/integrations/azure-devops/constants';

const conn = (over: Partial<Parameters<typeof connectionStatus>[0]> = {}) => ({
  status: 'connected' as const,
  tokenExpiresOn: '2026-12-31',
  lastErrorCode: null,
  ...over,
});

describe('connectionStatus', () => {
  it('is connected well before the expiry date', () => {
    expect(connectionStatus(conn(), '2026-11-10')).toBe('connected');
  });

  it(`is expiring ${TOKEN_EXPIRY_WARNING_DAYS} days before the expiry date, and on it`, () => {
    expect(connectionStatus(conn(), '2026-12-16')).toBe('connected');
    expect(connectionStatus(conn(), '2026-12-17')).toBe('expiring');
    expect(connectionStatus(conn(), '2026-12-31')).toBe('expiring');
  });

  it('is stopped once past the expiry date', () => {
    expect(connectionStatus(conn(), '2027-01-01')).toBe('stopped');
  });

  it('is stopped after an UNAUTHORIZED or FORBIDDEN sync', () => {
    expect(connectionStatus(conn({ lastErrorCode: 'UNAUTHORIZED' }), '2026-11-10')).toBe('stopped');
    expect(connectionStatus(conn({ lastErrorCode: 'FORBIDDEN' }), '2026-11-10')).toBe('stopped');
  });

  it('stays connected after a passing failure (rate limit, outage)', () => {
    expect(connectionStatus(conn({ lastErrorCode: 'UNAVAILABLE' }), '2026-11-10')).toBe('connected');
  });

  it('stays stopped once the sync has stopped it', () => {
    expect(connectionStatus(conn({ status: 'stopped' }), '2026-11-10')).toBe('stopped');
  });
});
