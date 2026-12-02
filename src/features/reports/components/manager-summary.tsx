'use client';

import { PanelCard } from '@/components/panel-card';
import { notify } from '@/lib/notify';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { ReportsView } from '../types/reports-view';
import { managerSummary } from '../utils/report-display';

const COPY = REPORTS_COPY.summary;

/** "Summary for your manager" (canvas "Reports", the hero card): plain sentences and a Copy button. */
export function ManagerSummary({
  view,
  periodName,
  index,
}: {
  view: ReportsView;
  periodName: string;
  index?: number;
}) {
  const text = managerSummary(view, periodName);
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => void notify.success(COPY.copied),
      () => void notify.error(COPY.copyFailed),
    );

  return (
    <PanelCard
      title={COPY.title}
      tone="hero"
      index={index}
      action={
        <button
          type="button"
          onClick={() => void copy()}
          className="min-h-11 rounded-pill bg-brand px-4 text-xs font-medium text-brand-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring print:hidden"
        >
          {COPY.copy}
        </button>
      }
    >
      <p className="text-[13px] leading-relaxed whitespace-pre-line">{text}</p>
    </PanelCard>
  );
}
