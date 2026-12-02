'use client';

import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';

import { formatDayRange } from '@/lib/format';
import { notify } from '@/lib/notify';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { useUpdateWorkItem } from '../hooks/use-work-item-mutations';
import type { WorkItemRow } from '../types/work-items-view';
import type { DateWindow } from '../utils/nudge-dates';

const COPY = WORK_ITEMS_COPY.panel;

const nudgeButton =
  'grid size-11 place-items-center rounded-control bg-card outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

interface DateNudgerProps {
  id: string;
  nudge: NonNullable<WorkItemRow['nudge']>;
  /** The item's dates now. */
  window: DateWindow;
  currentYear: number;
}

/**
 * ‹ dates › (canvas): moves a manual or Excel item one working day earlier or later through `updateWorkItem`.
 * Azure DevOps items never get this (their dates are read-only).
 */
export function DateNudger({ id, nudge, window, currentYear }: DateNudgerProps) {
  const update = useUpdateWorkItem();
  const move = (to: DateWindow) =>
    update.mutate({ id, ...to }, { onSuccess: () => void notify.success(COPY.moved) });
  return (
    <div className="flex items-center justify-between gap-2 rounded-control bg-background p-2">
      <button
        type="button"
        aria-label={COPY.earlier}
        disabled={update.isPending}
        onClick={() => move(nudge.earlier)}
        className={nudgeButton}
      >
        <ChevronLeftIcon className="size-4" aria-hidden />
      </button>
      <output aria-live="polite" className="text-center text-base">
        {formatDayRange({ from: window.start, to: window.end }, currentYear)}
      </output>
      <button
        type="button"
        aria-label={COPY.later}
        disabled={update.isPending}
        onClick={() => move(nudge.later)}
        className={nudgeButton}
      >
        <ChevronRightIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
