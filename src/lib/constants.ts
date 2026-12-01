import { BREAKPOINT_APP } from '@/lib/tokens.generated';

/**
 * Width (px) from which the app shows the desktop layout and top nav; below it, the bottom pill nav.
 * Comes from `breakpoint.app` in design/tokens.json, which is also the Tailwind `app:` breakpoint.
 */
export const MOBILE_BREAKPOINT_PX = Number.parseInt(BREAKPOINT_APP, 10);

/** Media query that matches the desktop layout (at or above the app breakpoint). */
export const DESKTOP_MEDIA_QUERY = `(min-width: ${MOBILE_BREAKPOINT_PX}px)`;

/** Media query for the operating system's reduced-motion preference. */
export const REDUCED_MOTION_MEDIA_QUERY = '(prefers-reduced-motion: reduce)';
