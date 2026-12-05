'use client';

import { ExternalLinkIcon } from 'lucide-react';
import dynamic from 'next/dynamic';

import { HealthChip } from '@/components/health-chip';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { PERCENT } from '@/lib/format';
import { healthExplanation } from '@/lib/health-display';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import type { WorkItemRow } from '../types/work-items-view';
import {
  assigneeNames,
  datesText,
  remainingText,
  sourceLabel,
  stateText,
  syncedText,
} from '../utils/work-items-display';
import { DateNudger } from './date-nudger';

const COPY = WORK_ITEMS_COPY.panel;
const DetailsForm = dynamic(() => import('./work-item-details-form'), {
  loading: () => <div aria-hidden="true" className="h-64" />,
});

const hasOverdueUnpinnedEffort = (row: WorkItemRow): boolean =>
  row.health === 'overdue' &&
  (row.remainingDays ?? row.estimateDays) !== null &&
  row.assignees.some((a) => a.pinnedPct === null);

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-control bg-background p-3">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 text-sm">{value}</div>
    </div>
  );
}

function AzureDevOpsDates({ row, currentYear, syncedMinutesAgo }: PanelProps) {
  return (
    <div className="flex flex-col gap-2 rounded-control bg-background p-3">
      <p className="text-base">{datesText(row, currentYear)}</p>
      <p className="text-xs text-muted-foreground">{COPY.adoDates(syncedText(syncedMinutesAgo))}</p>
      {row.url && (
        <a
          href={row.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-pill text-sm underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COPY.openInAdo}
          <ExternalLinkIcon className="size-3.5" aria-hidden />
        </a>
      )}
    </div>
  );
}

function Dates({ row, currentYear, syncedMinutesAgo }: PanelProps) {
  if (row.isReadOnly)
    return <AzureDevOpsDates row={row} currentYear={currentYear} syncedMinutesAgo={syncedMinutesAgo} />;
  if (row.nudge && row.start && row.end) {
    return (
      <DateNudger
        id={row.id}
        nudge={row.nudge}
        window={{ start: row.start, end: row.end }}
        currentYear={currentYear}
      />
    );
  }
  return <p className="rounded-control bg-background p-3 text-sm">{datesText(row, currentYear)}</p>;
}

function DailyLoad({ pct, overdueNote }: { pct: number | null; overdueNote: boolean }) {
  const reduced = useReducedMotion();
  if (pct === null) return null;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="text-xs text-muted-foreground">{COPY.dailyLoad}</div>
      <div className="h-7 overflow-hidden rounded-pill bg-muted">
        <div
          className={cn(
            'flex h-full w-(--fill) min-w-18 items-center rounded-pill pl-3 text-xs text-brand-foreground',
            pct >= PERCENT ? 'bg-over' : 'bg-brand',
            !reduced && 'transition-[width] duration-900 ease-brand',
          )}
          style={{ '--fill': `${Math.min(pct, PERCENT)}%` }}
        >
          {WORK_ITEMS_COPY.perDay(pct)}
        </div>
      </div>
      {overdueNote && <p className="text-xs text-muted-foreground">{COPY.overdueEffortNote}</p>}
    </div>
  );
}

interface PanelProps {
  row: WorkItemRow;
  currentYear: number;
  syncedMinutesAgo: number | null;
}

/**
 * One item's details (canvas side panel; a sheet on phones): source, title, health and state, assignee and
 * remaining work, the dates (‹ › nudge for manual and Excel items; read-only with "Open in Azure DevOps" for
 * synced ones), the daily load, why it has its health, and the editable details.
 */
export function WorkItemPanel(props: PanelProps) {
  const { row } = props;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-xs text-muted-foreground">{sourceLabel(row)}</p>
        <h2 className="mt-1 text-lg leading-snug font-medium">{row.title}</h2>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <HealthChip item={row} />
        <span className="rounded-pill bg-muted px-2.5 py-0.5 text-xs">{stateText(row)}</span>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <Tile label={COPY.assignee} value={assigneeNames(row)} />
        <Tile label={COPY.remaining} value={remainingText(row)} />
      </div>
      <section aria-label={COPY.dates} className="flex flex-col gap-1.5">
        <div className="text-xs text-muted-foreground">{row.nudge ? COPY.datesMovable : COPY.dates}</div>
        <Dates {...props} />
      </section>
      <DailyLoad pct={row.dailyLoadPct} overdueNote={hasOverdueUnpinnedEffort(row)} />
      <p className="text-sm text-muted-foreground">{healthExplanation(row)}</p>
      {row.isMissingFromLastImport && <p className="text-sm">{COPY.missing}</p>}
      <DetailsForm key={row.id} row={row} />
    </div>
  );
}
