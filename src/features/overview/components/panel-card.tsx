'use client';

import { type ReactNode, useId } from 'react';

import { cva } from 'class-variance-authority';

import { Skeleton } from '@/components/ui/skeleton';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { CARD_STAGGER_MS } from '../constants/overview-copy';

const cardVariants = cva(
  'relative flex flex-col gap-3 rounded-card-mobile p-card shadow-card app:rounded-card',
  {
    variants: {
      tone: {
        card: 'bg-card text-card-foreground',
        hero: 'bg-hero text-hero-foreground',
      },
    },
    defaultVariants: { tone: 'card' },
  },
);

interface PanelCardProps {
  /** The card's heading; it also names the region for screen readers. */
  title: ReactNode;
  /** Small grey text at the right of the heading (a date range, a count). */
  aside?: ReactNode;
  /** Position in the bento grid; sets the entry stagger. */
  index?: number;
  tone?: 'card' | 'hero';
  className?: string;
  children: ReactNode;
}

/** One bento card of the Overview: a labelled region with a heading row, fading up on entry. */
export function PanelCard({ title, aside, index = 0, tone, className, children }: PanelCardProps) {
  const reduced = useReducedMotion();
  const headingId = useId();

  return (
    <section
      aria-labelledby={headingId}
      className={cn(cardVariants({ tone }), !reduced && 'animate-card-in', className)}
      style={{ '--delay': `${index * CARD_STAGGER_MS}ms` }}
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id={headingId} className="text-base font-medium">
          {title}
        </h2>
        {aside && (
          <span className={cn('text-xs', tone === 'hero' ? 'text-hero-muted' : 'text-muted-foreground')}>
            {aside}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

/** The loading placeholder of one panel. */
export function PanelSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('h-48 w-full rounded-card-mobile bg-muted app:rounded-card', className)} />;
}
