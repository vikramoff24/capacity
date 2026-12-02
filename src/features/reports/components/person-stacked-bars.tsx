'use client';

import { PanelCard } from '@/components/panel-card';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDays, formatPercent, PERCENT } from '@/lib/format';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { ReportPersonRow, ReportsView } from '../types/reports-view';

const COPY = REPORTS_COPY.bars;

/** Each segment's share of the person's working days, as a CSS width (`--w`), grown by the `.fill` transition. */
interface Segments {
  assigned: number;
  over: number;
  leave: number;
  free: number;
}

/**
 * The orange "Over 100%" segment (canvas legend): the person's overloaded days, or the load above what was
 * available when that is larger. An overloaded day counts as one day over (the canvas reads 200% days that
 * way); the rest of the load is "assigned", capped at what was available.
 */
function segmentsOf(p: ReportPersonRow): Segments {
  const over = Math.min(p.load, Math.max(p.overloadDays, p.load - p.available));
  const assigned = Math.min(p.load - over, p.available);
  return { assigned, over, leave: p.leave, free: p.free };
}

const width = (days: number, working: number) => `${working > 0 ? (days / working) * PERCENT : 0}%`;
const daysNumber = (days: number) => formatDays(days).replace(/ days?$/, '');

const LEGEND = [
  { label: COPY.legend.assigned, swatch: 'bg-brand' },
  { label: COPY.legend.leave, swatch: 'bg-foreground' },
  { label: COPY.legend.free, swatch: 'border border-dashed border-muted-foreground' },
  { label: COPY.legend.over, swatch: 'bg-over' },
];

function PersonBar({ person, animate }: { person: ReportPersonRow; animate: boolean }) {
  const s = segmentsOf(person);
  const total = Math.max(person.working, s.assigned + s.over + s.leave + s.free);
  const segment = cn(
    'block h-full transition-[width] duration-(--token-motion-duration-bars) ease-brand',
    animate && 'animate-bar-grow',
  );

  return (
    <li className="grid grid-cols-[80px_minmax(0,1fr)_56px] items-center gap-3 py-2 max-app:grid-cols-[64px_minmax(0,1fr)_44px]">
      <span className="truncate text-sm">{person.name}</span>
      <div
        role="img"
        aria-label={COPY.aria({
          name: person.name,
          assigned: formatDays(person.load),
          leave: formatDays(person.leave),
          free: formatDays(person.free),
          pct: formatPercent(person.utilisation),
        })}
        className="flex h-6.5 gap-0.5 overflow-hidden rounded-pill bg-background"
      >
        <span
          className={cn(
            segment,
            'grid w-(--w) place-items-center overflow-hidden bg-brand text-[11px] whitespace-nowrap text-brand-foreground',
          )}
          style={{ '--w': width(s.assigned, total) }}
        >
          {s.assigned > 0 ? `${daysNumber(s.assigned)}d` : ''}
        </span>
        <span className={cn(segment, 'w-(--w) bg-over')} style={{ '--w': width(s.over, total) }} />
        <span className={cn(segment, 'w-(--w) bg-foreground')} style={{ '--w': width(s.leave, total) }} />
        <span
          className={cn(segment, 'w-(--w) rounded-r-pill border border-dashed border-muted-foreground')}
          style={{ '--w': width(s.free, total) }}
        />
      </div>
      <span className="text-right text-sm">{formatPercent(person.utilisation)}</span>
    </li>
  );
}

/** "By person" (canvas "Reports"): each person's working days split into assigned, over, leave and free. */
export function PersonStackedBars({ view, index }: { view: ReportsView; index?: number }) {
  const reduced = useReducedMotion();

  return (
    <PanelCard
      title={COPY.title}
      index={index}
      action={
        <ul className="flex flex-wrap gap-3 text-[11px] text-muted-foreground max-app:hidden">
          {LEGEND.map((item) => (
            <li key={item.label} className="flex items-center gap-1.5">
              <span aria-hidden className={cn('size-2.5 rounded-[3px]', item.swatch)} />
              {item.label}
            </li>
          ))}
        </ul>
      }
    >
      <ul>
        {view.people.map((person) => (
          <PersonBar key={person.personId} person={person} animate={!reduced} />
        ))}
      </ul>
      <p className="text-[11px] text-muted-foreground">{COPY.note}</p>
    </PanelCard>
  );
}
