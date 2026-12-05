'use client';

import { useState } from 'react';

import Link from 'next/link';

import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { LEAVE_COPY } from '../constants/leave-copy';
import type { LeaveView } from '../types/leave-view';
import { AddLeaveForm } from './add-leave-form';

const COPY = LEAVE_COPY;

function EmptyTeamNotice() {
  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-hero-muted">{COPY.form.emptyTeam}</p>
      <Link
        href="/people"
        className="inline-flex min-h-11 items-center rounded-pill bg-brand px-5 text-sm font-medium text-brand-foreground outline-none hover:bg-brand/90 focus-visible:ring-2 focus-visible:ring-ring"
      >
        {COPY.form.goToPeople}
      </Link>
    </div>
  );
}

/** Desktop: the hero "Add leave" card beside the content. Phones: a floating button opening a bottom sheet. */
export function AddLeave({ view }: { view: LeaveView }) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  const hasPeople = view.people.length > 0;

  return (
    <>
      <aside
        aria-labelledby="add-leave-title"
        className={cn(
          'flex-none rounded-card bg-hero p-card text-hero-foreground shadow-card max-app:hidden app:w-80',
          !reduced && 'animate-card-in',
        )}
      >
        <h2 id="add-leave-title" className="mb-3.5 text-base font-medium">
          {COPY.form.title}
        </h2>
        {hasPeople ? <AddLeaveForm view={view} /> : <EmptyTeamNotice />}
      </aside>
      {hasPeople && (
        <>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="fixed right-4.5 bottom-24 z-20 h-13 rounded-pill bg-brand px-5 text-sm font-medium text-brand-foreground shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring app:hidden"
          >
            {COPY.form.open}
          </button>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetContent
              side="bottom"
              className="rounded-t-[28px] border-0 bg-hero px-5 pt-3 pb-7 text-hero-foreground"
            >
              <SheetTitle className="text-lg font-medium text-hero-foreground">{COPY.form.title}</SheetTitle>
              <SheetDescription className="sr-only">{COPY.form.description}</SheetDescription>
              <AddLeaveForm view={view} onSaved={() => setOpen(false)} />
            </SheetContent>
          </Sheet>
        </>
      )}
    </>
  );
}
