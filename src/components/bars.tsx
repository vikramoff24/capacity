'use client';

import { useState, useSyncExternalStore } from 'react';

import { cva } from 'class-variance-authority';
import { motion } from 'motion/react';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatPercent } from '@/lib/format';
import { DURATION_BARS, EASE_OUT_POINTS, toSeconds } from '@/lib/motion';

export interface BarItem {
  id: string;
  /** Short text under the bar (initials, weekday). */
  label: string;
  /** Full name for screen readers; defaults to `label`. */
  name?: string;
  /** Ratio 0..1 (above 1 is drawn full height). */
  value: number;
  /** Drawn in the accent colour, with its tip shown until another bar is hovered. */
  highlight?: boolean;
  /** Text of the yellow pill shown on hover and focus. */
  tip: string;
}

interface BarsProps {
  items: BarItem[];
  className?: string;
}

const noSubscription = () => () => undefined;

/** Keeps a 0% bar visible as a dot, like the canvas. */
const MIN_BAR_PERCENT = 4;
const FULL_PERCENT = 100;

const barVariants = cva('block w-2.5 origin-bottom rounded-pill h-(--bar-height) transition-colors', {
  variants: {
    tone: { normal: 'bg-stripes', highlight: 'bg-brand', active: 'bg-foreground' },
  },
});

function toneOf(item: BarItem, activeId: string | null): 'active' | 'highlight' | 'normal' {
  if (activeId === item.id) return 'active';
  return item.highlight ? 'highlight' : 'normal';
}

const barHeight = (value: number): string =>
  `${Math.min(FULL_PERCENT, Math.max(MIN_BAR_PERCENT, value * FULL_PERCENT))}%`;

/**
 * Vertical bar chart (Team load, Reports). Bars grow from the bottom; hover or focus fills a bar
 * ink and pops its tip in a yellow pill above it (motion spec #3).
 */
export function Bars({ items, className }: BarsProps) {
  const reduced = useReducedMotion();
  const [activeId, setActiveId] = useState<string | null>(null);
  // The pills stay inside the chart (QA-08): Radix shifts them within this box instead of the viewport, so the
  // resting "200% on 12–13 Nov" pill of the first bar never sticks out past the card's edge.
  const [chart, setChart] = useState<HTMLDivElement | null>(null);

  // The resting tip opens only after hydration: an open tooltip puts Radix's generated id in the trigger's
  // `aria-describedby`, and that id differed between server and browser (a hydration mismatch).
  const hydrated = useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
  const isOpen = (item: BarItem) =>
    hydrated && (activeId === item.id || (activeId === null && item.highlight === true));
  const handleOpenChange = (id: string) => (open: boolean) =>
    setActiveId((current) => (open ? id : current === id ? null : current));

  return (
    <TooltipProvider delayDuration={0}>
      <div ref={setChart} className={cn('flex h-44 items-end justify-between gap-1 pt-8', className)}>
        {items.map((item) => (
          <Tooltip key={item.id} open={isOpen(item)} onOpenChange={handleOpenChange(item.id)}>
            <TooltipTrigger className="flex h-full min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span
                className="flex h-full w-full items-end justify-center"
                style={{ '--bar-height': barHeight(item.value) }}
              >
                <motion.span
                  className={barVariants({ tone: toneOf(item, activeId) })}
                  initial={reduced ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: toSeconds(DURATION_BARS), ease: EASE_OUT_POINTS }}
                />
              </span>
              {/* The name comes from the content, not aria-label: the visible initials would otherwise be
                  missing from the accessible name (WCAG 2.5.3, axe label-content-name-mismatch). */}
              <span aria-hidden className="text-xs text-muted-foreground">
                {item.label}
              </span>
              <span className="sr-only">{`${item.name ?? item.label}, ${formatPercent(item.value)}`}</span>
            </TooltipTrigger>
            <TooltipContent
              side="top"
              sideOffset={4}
              showArrow={false}
              collisionBoundary={chart}
              collisionPadding={0}
              sticky="always"
              className={cn(
                'rounded-pill bg-brand px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-brand-foreground',
                reduced ? 'animate-none' : 'duration-(--token-motion-duration-pop) ease-pop',
              )}
            >
              {item.tip}
            </TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  );
}
