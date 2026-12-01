'use client';

import { useId, useState } from 'react';

import { ChevronDownIcon } from 'lucide-react';

import { QueryState } from '@/components/query-state';
import { cn } from '@/lib/cn';

import { OVERVIEW_COPY } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import { type AwayGroup, awayGroups } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.away;

/** One accordion section: the heading button shows how many; the rows open below it (motion spec #7). */
function Section({ group, open, onToggle }: { group: AwayGroup; open: boolean; onToggle: () => void }) {
  const panelId = useId();
  return (
    <div className="border-b border-border last:border-b-0">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex min-h-11 w-full items-center justify-between gap-3 rounded-control text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {group.heading}
        <span className="flex items-center gap-1 text-muted-foreground">
          {group.rows.length}
          <ChevronDownIcon
            aria-hidden
            className={cn(
              'size-4 transition-transform duration-(--token-motion-duration-base)',
              open && 'rotate-180',
            )}
          />
        </span>
      </button>
      <ul id={panelId} hidden={!open} className="flex flex-col gap-1.5 pb-3 text-sm">
        {group.rows.map((row) => (
          <li key={row.id} className="flex animate-in justify-between gap-3 fade-in-0">
            <span>{row.name}</span>
            <span className="text-muted-foreground">{row.dates}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Away this week": leave grouped by type, then holidays; the first group starts open. */
export function AwayThisWeek({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();
  const [toggled, setToggled] = useState<ReadonlySet<string>>(new Set());

  /** A group is open when it is the first XOR the viewer toggled it. */
  const isOpen = (id: string, i: number) => (i === 0) !== toggled.has(id);
  const toggle = (id: string) =>
    setToggled((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={(view) => view.awayThisWeek.length === 0}
      empty={
        <PanelCard title={COPY.title} index={index} className={className}>
          <p className="text-sm text-muted-foreground">{COPY.empty}</p>
        </PanelCard>
      }
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => (
        <PanelCard title={COPY.title} index={index} className={className}>
          <div>
            {awayGroups(view).map((group, i) => (
              <Section
                key={group.id}
                group={group}
                open={isOpen(group.id, i)}
                onToggle={() => toggle(group.id)}
              />
            ))}
          </div>
        </PanelCard>
      )}
    </QueryState>
  );
}
