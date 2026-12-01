'use client';

import { type ReactNode, useId } from 'react';

import { cva } from 'class-variance-authority';
import { motion } from 'motion/react';

import { Skeleton } from '@/components/ui/skeleton';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { DURATION_SLOW, EASE_OUT_POINTS, toSeconds } from '@/lib/motion';

import { CARD_STAGGER_MS } from '../constants/overview-copy';

/** Cards fade up 14px from a blur (motion spec #1). */
const ENTRY_OFFSET_PX = 14;
const ENTRY_BLUR = 'blur(8px)';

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
    <motion.section
      aria-labelledby={headingId}
      className={cn(cardVariants({ tone }), className)}
      initial={reduced ? false : { opacity: 0, y: ENTRY_OFFSET_PX, filter: ENTRY_BLUR }}
      animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
      transition={{
        duration: toSeconds(DURATION_SLOW),
        ease: EASE_OUT_POINTS,
        delay: toSeconds(index * CARD_STAGGER_MS),
      }}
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
    </motion.section>
  );
}

/** The loading placeholder of one panel. */
export function PanelSkeleton({ className }: { className?: string }) {
  return <Skeleton className={cn('h-48 w-full rounded-card-mobile bg-muted app:rounded-card', className)} />;
}
