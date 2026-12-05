'use client';

import { RefreshCwIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { notify } from '@/lib/notify';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { useSyncNowLazy } from '../hooks/use-sync-now-lazy';

/** "Sync now": pulls Azure DevOps at once instead of waiting for the 5-minute poll; disabled when disconnected. */
export function SyncNowButton({ isConnected = true }: { isConnected?: boolean }) {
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
      title={isConnected ? undefined : WORK_ITEMS_COPY.syncNotConnected}
      className="min-h-11 rounded-pill bg-card px-4"
      disabled={!isConnected || sync.isPending}
      onClick={run}
    >
      <RefreshCwIcon className="size-4" aria-hidden />
      {sync.isPending ? WORK_ITEMS_COPY.syncing : WORK_ITEMS_COPY.syncNow}
    </Button>
  );
}
