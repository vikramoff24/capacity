'use client';

import { useState } from 'react';

import { cva } from 'class-variance-authority';
import { CheckIcon } from 'lucide-react';
import Link from 'next/link';

import { LazyConfetti } from '@/components/lazy-charts';
import { QueryState } from '@/components/query-state';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { MOBILE_ATTENTION_LIMIT, OVERVIEW_COPY, OVERVIEW_LINKS } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import { toggleResolved, useResolvedAttention } from '../hooks/use-resolved-attention';
import type { OverviewView } from '../types/overview-view';
import { type AttentionRow, attentionRows } from '../utils/overview-display';
import { PanelCard, PanelSkeleton } from './panel-card';

const COPY = OVERVIEW_COPY.attention;
const KINDS = ['overdue', 'at_risk', 'overloaded'] as const;

const segmentVariants = cva('h-1.5 grow-(--count) rounded-pill', {
  variants: { kind: { overdue: 'bg-over', at_risk: 'bg-brand', overloaded: 'bg-hero-muted' } },
});

/** Overdue / At risk / Over counts with a segmented bar (canvas). */
function Segments({ view }: { view: OverviewView }) {
  const counts = KINDS.map((kind) => ({
    kind,
    count: view.needsAttention.filter((e) => e.kind === kind).length,
  })).filter((s) => s.count > 0);
  return (
    <div className="flex flex-col gap-1.5">
      <p className="flex gap-3 text-xs text-hero-muted">
        {counts.map((s) => (
          <span key={s.kind}>
            {COPY.tag[s.kind]} {s.count}
          </span>
        ))}
      </p>
      <div aria-hidden="true" className="flex gap-1">
        {counts.map((s) => (
          <span key={s.kind} className={segmentVariants({ kind: s.kind })} style={{ '--count': s.count }} />
        ))}
      </div>
    </div>
  );
}

interface RowProps {
  row: AttentionRow;
  resolved: boolean;
  burst: boolean;
  onToggle: () => void;
  phoneHidden: boolean;
}

/** One entry: avatar, title, "tag · detail", and the resolve button (check pops, dots burst). */
function Row({ row, resolved, burst, onToggle, phoneHidden }: RowProps) {
  const reduced = useReducedMotion();
  const content = (
    <>
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-full border border-hero-muted text-xs"
      >
        {row.initials}
      </span>
      {/* The full text on hover, where the card is too narrow for it (QA-09). */}
      <span
        title={`${row.title} · ${row.tag} · ${row.detail}`}
        className={cn('min-w-0 flex-1', resolved && 'line-through opacity-50')}
      >
        <span className="block truncate text-sm">{row.title}</span>
        <span className="block truncate text-xs text-hero-muted">
          {row.tag} · {row.detail}
        </span>
      </span>
    </>
  );

  return (
    <li className={cn('flex items-center gap-2', phoneHidden && 'max-app:hidden')}>
      {row.href ? (
        <Link
          href={row.href}
          className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-control outline-none hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring"
        >
          {content}
        </Link>
      ) : (
        <div className="flex min-h-11 min-w-0 flex-1 items-center gap-3">{content}</div>
      )}
      <button
        type="button"
        aria-pressed={resolved}
        aria-label={resolved ? COPY.reopen(row.title) : COPY.resolve(row.title)}
        onClick={onToggle}
        className="relative grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="grid size-6 place-items-center rounded-full border border-hero-muted">
          {resolved && (
            <span
              className={cn(
                'grid size-6 place-items-center rounded-full bg-brand text-brand-foreground',
                !reduced && 'animate-pop-in',
              )}
            >
              <CheckIcon className="size-3.5" aria-hidden />
            </span>
          )}
        </span>
        <LazyConfetti trigger={burst && resolved ? row.id : null} />
      </button>
    </li>
  );
}

/** The hero card: overdue, then at-risk items, then overloaded people; "resolve" marks one for this session. */
export function NeedsAttentionCard({ index, className }: { index?: number; className?: string }) {
  const query = useOverview();
  const resolvedIds = useResolvedAttention();
  const [lastResolved, setLastResolved] = useState<string | null>(null);

  const toggle = (id: string) => {
    setLastResolved(resolvedIds.has(id) ? null : id);
    toggleResolved(id);
  };

  return (
    <QueryState
      query={query}
      errorMessage={OVERVIEW_COPY.loadError}
      isEmpty={(view) => view.needsAttention.length === 0}
      empty={
        <PanelCard title={COPY.title} tone="hero" index={index} className={className}>
          <p className="text-sm text-hero-muted">{COPY.empty}</p>
        </PanelCard>
      }
      skeleton={<PanelSkeleton className={className} />}
    >
      {(view) => {
        const rows = attentionRows(view);
        const done = rows.filter((r) => resolvedIds.has(r.id)).length;
        return (
          <PanelCard
            title={COPY.title}
            aside={COPY.resolved(done, rows.length)}
            tone="hero"
            index={index}
            className={className}
          >
            <Segments view={view} />
            <ul className="flex flex-col gap-1">
              {rows.map((row, i) => (
                <Row
                  key={row.id}
                  row={row}
                  resolved={resolvedIds.has(row.id)}
                  burst={lastResolved === row.id}
                  onToggle={() => toggle(row.id)}
                  phoneHidden={i >= MOBILE_ATTENTION_LIMIT}
                />
              ))}
            </ul>
            <Link
              href={OVERVIEW_LINKS.work}
              className="grid min-h-11 place-items-center rounded-pill bg-hero-foreground/10 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring app:hidden"
            >
              {COPY.seeAll(rows.length)}
            </Link>
          </PanelCard>
        );
      }}
    </QueryState>
  );
}
