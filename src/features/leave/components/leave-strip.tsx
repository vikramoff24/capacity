'use client';

import { cva } from 'class-variance-authority';
import Link from 'next/link';

import { PanelCard } from '@/components/panel-card';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatWeekday } from '@/lib/format';

import { LEAVE_COPY, STRIP_STAGGER_MS } from '../constants/leave-copy';
import type { LeaveView } from '../types/leave-view';
import { phoneWeek, type StripCellKind, stripCells } from '../utils/leave-display';

const COPY = LEAVE_COPY.strip;

const cellVariants = cva('block h-5.5 rounded-md', {
  variants: {
    kind: {
      free: 'bg-background',
      weekend: 'bg-muted opacity-45',
      holiday: 'bg-brand',
      annual: 'bg-foreground',
      sick: 'bg-over',
      pending: 'border-[1.5px] border-dashed border-foreground',
    },
    today: { true: 'outline-[1.5px] outline-muted-foreground outline-solid', false: '' },
  },
});

const LEGEND: { kind: StripCellKind; label: string }[] = [
  { kind: 'annual', label: COPY.legend.annual },
  { kind: 'sick', label: COPY.legend.sick },
  { kind: 'pending', label: COPY.legend.pending },
  { kind: 'holiday', label: COPY.legend.holiday },
];

/** Days of the month off the phone's week are hidden below the app breakpoint (canvas "Leave — mobile"). */
const offWeek = (week: Set<string>, date: string) => (week.has(date) ? '' : 'max-app:hidden');

/**
 * "Who's away" (canvas "Leave"): a person × day table for the month; each cell says in words what it is
 * (title and screen-reader text), so colour is never the only signal. Shows an empty-team state when 0 people exist.
 */
export function LeaveStrip({ view, index }: { view: LeaveView; index?: number }) {
  const reduced = useReducedMotion();
  const week = phoneWeek(view);

  if (view.people.length === 0) {
    return (
      <PanelCard title={COPY.title} index={index}>
        <p className="text-sm text-muted-foreground">{COPY.empty}</p>
        <Link
          href="/people"
          className="inline-flex min-h-11 items-center self-start rounded-pill border border-border px-4 text-sm outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COPY.goToPeople}
        </Link>
      </PanelCard>
    );
  }

  return (
    <PanelCard title={COPY.title} index={index}>
      {/* A scroll area keyboard users can reach and scroll (axe scrollable-region-focusable). */}
      <div
        role="region"
        aria-label={COPY.scrollLabel}
        // A labelled scroll region must be focusable so keyboard users can scroll it (WCAG 2.1.1, axe rule
        // scrollable-region-focusable); jsx-a11y does not know this pattern.
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className="overflow-x-auto rounded-control outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <table className="w-full min-w-0 table-fixed border-separate border-spacing-0.75 app:min-w-190">
          <caption className="sr-only">{COPY.caption}</caption>
          <thead>
            <tr className="text-[9px] text-muted-foreground max-app:text-[10px]">
              <th scope="col" className="w-20 text-left font-normal max-app:w-16">
                <span className="sr-only">{COPY.person}</span>
              </th>
              {view.days.map((day) => (
                <th
                  key={day.date}
                  scope="col"
                  className={cn(
                    'text-center font-normal',
                    day.date === view.today && 'font-semibold text-foreground',
                    offWeek(week, day.date),
                  )}
                >
                  <span className="app:hidden">{formatWeekday(day.date).charAt(0)} </span>
                  {Number(day.date.slice(-2))}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.people.map((person) => (
              <tr key={person.id}>
                <th scope="row" className="truncate text-left text-xs font-normal">
                  {person.name}
                </th>
                {stripCells(view, person.id).map((cell, i) => (
                  <td key={cell.date} title={cell.label} className={offWeek(week, cell.date)}>
                    <span
                      className={cn(
                        cellVariants({ kind: cell.kind, today: cell.isToday }),
                        !reduced && 'animate-in fade-in-0 fill-mode-both [animation-delay:var(--delay)]',
                      )}
                      style={{ '--delay': `${i * STRIP_STAGGER_MS}ms` }}
                    />
                    <span className="sr-only">{cell.label}</span>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="flex flex-wrap gap-3.5 text-[11px] text-muted-foreground">
        {LEGEND.map((item) => (
          <li key={item.kind} className="flex items-center gap-1.5">
            <span aria-hidden className={cn(cellVariants({ kind: item.kind }), 'size-2.5 rounded-[3px]')} />
            {item.label}
          </li>
        ))}
      </ul>
    </PanelCard>
  );
}
