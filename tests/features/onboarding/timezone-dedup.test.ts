import { describe, expect, it } from 'vitest';

import { canonicalTimeZone, resolveTimeZoneOptions } from '@/features/onboarding';

describe('onboarding timezone deduplication', () => {
  it('maps Asia/Calcutta to canonical Asia/Kolkata', () => {
    expect(canonicalTimeZone('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(canonicalTimeZone('America/New_York')).toBe('America/New_York');
  });

  it('does not add a duplicate Asia/Calcutta option alongside Asia/Kolkata', () => {
    const options = resolveTimeZoneOptions('Asia/Calcutta');
    expect(options.some((o) => o.value === 'Asia/Calcutta')).toBe(false);
    expect(options.filter((o) => o.value === 'Asia/Kolkata')).toHaveLength(1);
  });

  it('prepends non-preset valid time zones without duplicating presets', () => {
    const options = resolveTimeZoneOptions('Europe/Berlin');
    expect(options[0]).toEqual({ value: 'Europe/Berlin', label: 'Europe/Berlin' });
    expect(resolveTimeZoneOptions('UTC').filter((o) => o.value === 'UTC')).toHaveLength(1);
  });
});
