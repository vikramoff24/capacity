import { describe, expect, it } from 'vitest';

import { getToday, previousDay } from '@/lib/today';

describe('getToday', () => {
  it('is the calendar date in the team’s timezone', () => {
    const now = new Date('2026-11-10T20:00:00Z');
    expect(getToday('Asia/Kolkata', { now })).toBe('2026-11-11');
    expect(getToday('America/New_York', { now })).toBe('2026-11-10');
  });

  it('honours APP_TODAY', () => {
    expect(getToday('Asia/Kolkata', { now: new Date('2026-01-01T00:00:00Z'), appToday: '2026-11-10' })).toBe(
      '2026-11-10',
    );
  });
});

describe('previousDay', () => {
  it('crosses month and year ends', () => {
    expect(previousDay('2026-11-01')).toBe('2026-10-31');
    expect(previousDay('2027-01-01')).toBe('2026-12-31');
  });
});
