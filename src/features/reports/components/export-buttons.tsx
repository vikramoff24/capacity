'use client';

import { DownloadIcon } from 'lucide-react';

import { useTeamId } from '@/hooks/use-team-id';
import { CURRENT_TEAM } from '@/lib/query-keys';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { ExportFormat } from '../schema/export-params-schema';

const COPY = REPORTS_COPY.exports;
const BUTTON =
  'inline-flex min-h-11 items-center gap-1.5 rounded-pill border border-border bg-card px-3.5 text-[13px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring';
const FILES: { format: ExportFormat; label: string }[] = [
  { format: 'xlsx', label: COPY.xlsx },
  { format: 'csv', label: COPY.csv },
];

/** The export route's address for this range and format. */
function exportHref(
  teamId: string,
  { from, to, format }: { from: string; to: string; format: ExportFormat },
) {
  const params = new URLSearchParams({ from, to, format });
  if (teamId !== CURRENT_TEAM) params.set('team', teamId);
  return `/api/v1/reports/export?${params.toString()}`;
}

/** ↓ Excel, ↓ CSV (files from the server) and ↓ PDF (the browser's print dialog with the print stylesheet). */
export function ExportButtons({ from, to }: { from: string; to: string }) {
  const teamId = useTeamId();

  return (
    <div role="group" aria-label={COPY.label} className="flex flex-wrap gap-2 print:hidden">
      {FILES.map((file) => (
        <a
          key={file.format}
          href={exportHref(teamId, { from, to, format: file.format })}
          download
          aria-label={COPY.download(file.label)}
          className={BUTTON}
        >
          <DownloadIcon aria-hidden className="size-3.5" />
          {file.label}
        </a>
      ))}
      <button
        type="button"
        onClick={() => window.print()}
        aria-label={COPY.download(COPY.pdf)}
        className={BUTTON}
      >
        <DownloadIcon aria-hidden className="size-3.5" />
        {COPY.pdf}
      </button>
    </div>
  );
}
