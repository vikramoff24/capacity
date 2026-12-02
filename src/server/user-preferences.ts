import { eq } from 'drizzle-orm';

import { getDb } from '@/db/client';
import { userSettings } from '@/db/schema';
import { scoped } from '@/db/scoped';
import { logger } from '@/lib/logger';

import { requireOrg } from './auth';

/**
 * The signed-in user's "Reduce motion" setting (Settings → Appearance), for the app layout to provide to every
 * animated component. Off when it can't be read: motion is a preference, never a reason to fail the page.
 */
export async function loadReduceMotion(): Promise<boolean> {
  const { orgId, clerkUserId } = await requireOrg();
  try {
    const [mine] = await scoped(orgId, getDb()).select(
      userSettings,
      eq(userSettings.clerkUserId, clerkUserId),
    );
    return mine?.isReducedMotion ?? false;
  } catch (error) {
    logger.warn('user.settings.unreadable', {
      orgId,
      error: error instanceof Error ? error.name : 'unknown',
    });
    return false;
  }
}
