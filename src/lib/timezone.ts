import { DEFAULT_TIMEZONE } from './domain';

/** True when `value` is a valid IANA time zone accepted by `Intl.DateTimeFormat`. */
export function isTimeZone(value: string): boolean {
  if (!value || value !== value.trim()) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

/** Browser-detected IANA time zone when available and valid, or `fallback` (`Asia/Kolkata`). */
export function detectTimeZone(fallback = DEFAULT_TIMEZONE): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return zone && isTimeZone(zone) ? zone : fallback;
  } catch {
    return fallback;
  }
}
