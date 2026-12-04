import type { Metadata } from 'next';

import { LazyImportScreen } from '@/features/imports';
import { requireTeamOrg } from '@/server/auth';

export const metadata: Metadata = { title: 'Import · Capacity Planner' };

/** Settings → Import: nothing to prefetch; the upload, preview and confirm all run through server actions. */
export default async function ImportPage() {
  await requireTeamOrg();
  return <LazyImportScreen />;
}
