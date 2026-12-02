'use client';

import { XIcon } from 'lucide-react';

import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import type { WorkItemRow } from '../types/work-items-view';
import { sourceLabel } from '../utils/work-items-display';
import { WorkItemPanel } from './work-item-panel';

const COPY = WORK_ITEMS_COPY.panel;

interface WorkItemSheetProps {
  row: WorkItemRow;
  currentYear: number;
  syncedMinutesAgo: number | null;
  onClose: () => void;
}

/** Phones: the item's details in a bottom sheet (canvas "Work — mobile"); loaded only when an item opens. */
export default function WorkItemSheet({ onClose, ...panel }: WorkItemSheetProps) {
  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-dvh overflow-y-auto rounded-t-card-mobile bg-card p-card"
      >
        <SheetTitle className="sr-only">{panel.row.title}</SheetTitle>
        <SheetDescription className="sr-only">{sourceLabel(panel.row)}</SheetDescription>
        <SheetClose
          aria-label={COPY.close}
          className="ml-auto grid size-11 shrink-0 place-items-center rounded-pill outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <XIcon className="size-4" aria-hidden />
        </SheetClose>
        <WorkItemPanel {...panel} />
      </SheetContent>
    </Sheet>
  );
}
