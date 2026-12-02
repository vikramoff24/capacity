'use client';

import { PanelCard } from '@/components/panel-card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

import { IMPORT_COPY } from '../constants/import-copy';
import type { ImportPreviewResult } from '../schema/import-schema';

const COPY = IMPORT_COPY.result;

interface ImportPreviewProps {
  result: ImportPreviewResult;
  confirming: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** The preview of an upload: what would be imported, every problem (skipped or kept), and Confirm. */
export function ImportPreview({ result, confirming, onConfirm, onCancel }: ImportPreviewProps) {
  const { preview } = result;
  const counts = [
    { label: COPY.people, value: preview.people.length },
    { label: COPY.leaves, value: preview.leaves.length },
    { label: COPY.holidays, value: preview.holidays.length },
    { label: COPY.workItems, value: preview.workItems.length },
    { label: COPY.allocations, value: preview.allocations.length },
  ];

  return (
    <PanelCard title={COPY.title(result.fileName)} index={1}>
      <dl aria-label={COPY.counts} className="grid grid-cols-2 gap-2 app:grid-cols-5">
        {counts.map((c) => (
          <div key={c.label} className="rounded-2xl bg-muted p-3">
            <dt className="text-[11px] text-muted-foreground">{c.label}</dt>
            <dd className="text-2xl font-light">{c.value}</dd>
          </div>
        ))}
      </dl>
      <section aria-labelledby="import-problems">
        <h3 id="import-problems" className="mb-1 text-sm font-medium">
          {COPY.problems(preview.problems.length)}
        </h3>
        {preview.problems.length === 0 ? (
          <p className="text-sm text-muted-foreground">{COPY.noProblems}</p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {preview.problems.map((p) => (
              <li
                key={`${p.sheet}-${p.row}-${p.code}`}
                className="flex items-start justify-between gap-3 border-t border-border py-2 text-sm"
              >
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">{COPY.row(p.sheet, p.row)}</span>
                  {p.message}
                </span>
                <span
                  className={cn(
                    'flex-none rounded-pill px-2.5 py-0.5 text-[11px]',
                    p.skipped ? 'bg-over/20' : 'bg-muted',
                  )}
                >
                  {p.skipped ? COPY.skipped : COPY.kept}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          onClick={onConfirm}
          disabled={confirming}
          className="h-11 rounded-pill bg-brand px-5 text-brand-foreground hover:bg-brand/90"
        >
          {confirming ? COPY.confirming : COPY.confirm}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} className="h-11 rounded-pill px-5">
          {COPY.cancel}
        </Button>
      </div>
    </PanelCard>
  );
}
