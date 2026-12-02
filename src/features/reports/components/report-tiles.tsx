'use client';

import { cva } from 'class-variance-authority';

import { CountUp } from '@/components/count-up';
import { CARD_STAGGER_MS } from '@/components/panel-card';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDays, formatPercent, PERCENT } from '@/lib/format';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { ReportsView } from '../types/reports-view';
import { overloadNames } from '../utils/report-display';

const COPY = REPORTS_COPY.tiles;

const tileVariants = cva('flex flex-col gap-1 rounded-[22px] p-4 shadow-card', {
  variants: { hero: { true: 'bg-brand text-brand-foreground', false: 'bg-card text-card-foreground' } },
  defaultVariants: { hero: false },
});

interface Tile {
  id: string;
  label: string;
  value: number;
  suffix?: string;
  sub: string;
  hero?: boolean;
}

const daysNumber = (days: number) => formatDays(days).replace(/ days?$/, '');

function tilesOf({ totals, insights, ...view }: ReportsView): Tile[] {
  const overloadDays = insights.overloads.reduce((sum, o) => sum + o.days.length, 0);
  return [
    {
      id: 'capacity',
      label: COPY.capacity,
      value: totals.working,
      suffix: 'd',
      sub: COPY.capacitySub(totals.people),
    },
    {
      id: 'leave',
      label: COPY.leave,
      value: totals.leave,
      suffix: 'd',
      sub: COPY.leaveSub(formatPercent(totals.working > 0 ? totals.leave / totals.working : 0)),
    },
    {
      id: 'assigned',
      label: COPY.assigned,
      value: totals.load,
      suffix: 'd',
      sub: COPY.assignedSub(daysNumber(totals.available)),
    },
    {
      id: 'utilisation',
      label: COPY.utilisation,
      value: Math.round(totals.utilisation * PERCENT),
      suffix: '%',
      sub: COPY.utilisationSub,
      hero: true,
    },
    {
      id: 'overload',
      label: COPY.overload,
      value: overloadDays,
      sub: overloadDays > 0 ? overloadNames({ totals, insights, ...view }) : COPY.overloadNone,
    },
  ];
}

/** The five tiles (canvas "Reports"): capacity, leave, assigned, utilisation (the yellow tile) and overload days. */
export function ReportTiles({ view }: { view: ReportsView }) {
  const reduced = useReducedMotion();

  return (
    <ul
      aria-label={COPY.label}
      className="grid grid-cols-2 gap-gap app:grid-cols-[repeat(auto-fit,minmax(180px,1fr))]"
    >
      {tilesOf(view).map((tile, i) => (
        <li
          key={tile.id}
          className={cn(
            tileVariants({ hero: tile.hero }),
            !reduced && 'animate-card-in',
            i === 4 && 'max-app:col-span-2',
          )}
          style={{ '--delay': `${i * CARD_STAGGER_MS}ms` }}
        >
          <span className="text-[11px] opacity-75">{tile.label}</span>
          <CountUp
            value={tile.value}
            suffix={tile.suffix}
            decimals={Number.isInteger(tile.value) ? 0 : 1}
            className="text-[40px] leading-tight font-light tracking-tight"
          />
          <span className="text-[11px] opacity-75">{tile.sub}</span>
        </li>
      ))}
    </ul>
  );
}
