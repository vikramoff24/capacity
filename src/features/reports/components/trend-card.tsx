'use client';

import { PanelCard } from '@/components/panel-card';
import { formatPercent, PERCENT } from '@/lib/format';

import { REPORTS_COPY } from '../constants/reports-copy';

const COPY = REPORTS_COPY.trend;
/** Earlier periods the trend will show once their snapshots exist (canvas: three dashed slots). */
const EMPTY_SLOTS = ['slot-1', 'slot-2', 'slot-3'];

/** "Trend" (canvas "Reports"): this period's utilisation beside empty slots that fill in as months close. */
export function TrendCard({
  utilisation,
  label,
  index,
}: {
  utilisation: number;
  label: string;
  index?: number;
}) {
  const height = `${Math.min(utilisation, 1) * PERCENT}%`;

  return (
    <PanelCard title={COPY.title} index={index}>
      <div className="flex h-22.5 items-end gap-2.5" aria-hidden>
        {EMPTY_SLOTS.map((slot) => (
          <div key={slot} className="h-full flex-1 rounded-xl border border-dashed border-border" />
        ))}
        <div
          className="grid h-(--h) flex-1 place-items-center rounded-xl bg-brand text-[11px] text-brand-foreground"
          style={{ '--h': height }}
        >
          {label}
        </div>
      </div>
      <p className="sr-only">{`${label}: ${formatPercent(utilisation)}`}</p>
      <p className="text-xs leading-normal text-muted-foreground">{COPY.note}</p>
    </PanelCard>
  );
}
