'use client';

import { RefreshCwIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { notify } from '@/lib/notify';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { useSyncNowLazy } from '../hooks/use-sync-now-lazy';

/** "Sync now": pulls Azure DevOps at once instead of waiting for the 5-minute poll; every view refreshes. */
export function SyncNowButton() {
  const sync = useSyncNowLazy();
  const run = () =>
    sync.mutate(undefined, {
      onSuccess: (result) =>
        result.status === 'running'
          ? notify.info(WORK_ITEMS_COPY.syncRunning)
          : notify.success(WORK_ITEMS_COPY.synced),
    });
  return (
    <Button
      type="button"
      variant="outline"
      className="h-11 rounded-pill bg-card px-4 app:h-10"
      disabled={sync.isPending}
      onClick={run}
    >
      <RefreshCwIcon className="size-4" aria-hidden />
      {sync.isPending ? WORK_ITEMS_COPY.syncing : WORK_ITEMS_COPY.syncNow}
    </Button>
  );
}
