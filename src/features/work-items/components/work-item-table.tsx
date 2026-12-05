'use client';

import { cva } from 'class-variance-authority';

import { HealthChip } from '@/components/health-chip';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { healthTone } from '@/lib/health-display';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import type { WorkItemRow } from '../types/work-items-view';
import { assigneeNames, datesText, itemHandle, sourceLabel, stateText } from '../utils/work-items-display';

const ROW_STAGGER_MS = 30;
const COLUMNS = WORK_ITEMS_COPY.columns;

/** The dashed "No dates" chip in the row's ink on the yellow selected row. */
const ON_SELECTED_ROW = 'border-brand-foreground text-brand-foreground';

const rowVariants = cva('', {
  variants: { selected: { true: 'bg-brand text-brand-foreground', false: 'hover:bg-muted' } },
});

interface WorkItemTableProps {
  rows: WorkItemRow[];
  selectedId: string | null;
  currentYear: number;
  onOpen: (handle: string) => void;
}

const loadText = (row: WorkItemRow) => (row.dailyLoadPct === null ? '—' : `${row.dailyLoadPct}%`);

/** Desktop: the canvas table. The task title is the button that opens the item in the side panel. */
export function WorkItemTable({ rows, selectedId, currentYear, onOpen }: WorkItemTableProps) {
  const reduced = useReducedMotion();
  return (
    <div className="w-full min-w-0 flex-1 overflow-x-auto rounded-card bg-card px-3.5 pt-2.5 pb-3.5 shadow-card max-app:hidden">
      <table className="w-full min-w-180 border-separate border-spacing-y-1 text-sm">
        <caption className="sr-only">{WORK_ITEMS_COPY.tableLabel}</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            {[COLUMNS.task, COLUMNS.assignee, COLUMNS.dates, COLUMNS.state, COLUMNS.load, COLUMNS.health].map(
              (c) => (
                <th key={c} scope="col" className="px-2.5 py-2 font-normal">
                  {c}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const selected = row.id === selectedId;
            return (
              <tr
                key={row.id}
                className={cn(
                  rowVariants({ selected }),
                  !reduced && 'animate-card-in motion-reduce:animate-none',
                )}
                style={{ '--delay': `${i * ROW_STAGGER_MS}ms` }}
              >
                <td className="max-w-70 rounded-l-control px-2.5">
                  <button
                    type="button"
                    aria-current={selected ? 'true' : undefined}
                    onClick={() => onOpen(itemHandle(row))}
                    className="flex min-h-11 w-full min-w-0 flex-col items-start justify-center rounded-control text-left outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span className="w-full truncate" title={row.title}>
                      {row.title}
                    </span>
                    <span className="text-xs opacity-75">{sourceLabel(row)}</span>
                  </button>
                </td>
                <td className="px-2.5">{assigneeNames(row)}</td>
                <td className="px-2.5 whitespace-nowrap">{datesText(row, currentYear)}</td>
                <td className="px-2.5">{stateText(row)}</td>
                <td className="px-2.5 tabular-nums">{loadText(row)}</td>
                <td className="rounded-r-control px-2.5">
                  {/* On the yellow selected row a quiet chip takes the row's ink (contrast ≥ 4.5:1). */}
                  <HealthChip
                    item={row}
                    className={selected && healthTone(row) === 'no_dates' ? ON_SELECTED_ROW : undefined}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Phones: one card per item (canvas "Work — mobile"); tapping opens the details sheet. */
export function WorkItemCards({ rows, currentYear, onOpen }: Omit<WorkItemTableProps, 'selectedId'>) {
  return (
    <ul aria-label={WORK_ITEMS_COPY.tableLabel} className="flex flex-col gap-2 app:hidden">
      {rows.map((row) => (
        <li key={row.id}>
          <button
            type="button"
            onClick={() => onOpen(itemHandle(row))}
            className="flex min-h-11 w-full flex-col gap-1.5 rounded-card-mobile bg-card p-3.5 text-left shadow-card outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0 text-sm">{row.title}</span>
              <HealthChip item={row} />
            </span>
            <span className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {assigneeNames(row)} · {datesText(row, currentYear)}
              </span>
              <span>{loadText(row)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
