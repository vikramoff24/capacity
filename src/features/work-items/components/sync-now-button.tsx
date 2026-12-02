'use client';

import { RefreshCwIcon } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { useSyncNow } from '@/features/settings';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';

/** "Sync now": pulls Azure DevOps at once instead of waiting for the 5-minute poll; every view refreshes. */
export function SyncNowButton() {
  const sync = useSyncNow();
  const run = () =>
    sync.mutate(undefined, {
      onSuccess: (result) =>
        result.status === 'running'
          ? toast(WORK_ITEMS_COPY.syncRunning)
          : toast.success(WORK_ITEMS_COPY.synced),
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
