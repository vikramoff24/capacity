'use client';

import dynamic from 'next/dynamic';

import { ChoicePills } from '@/components/choice-pills';

import { REPORTS_COPY } from '../constants/reports-copy';
import type { CustomRangeValues } from '../schema/custom-range-schema';
import type { ReportPeriod, ReportPeriodId } from '../utils/report-display';

const COPY = REPORTS_COPY;
const CustomRange = dynamic(() => import('./custom-range').then((mod) => mod.CustomRange));
const CHOICES = [
  { value: 'week', label: COPY.periods.week },
  { value: 'month', label: COPY.periods.month },
  { value: 'custom', label: COPY.periods.custom },
] as const;

interface PeriodPickerProps {
  period: ReportPeriod;
  onChoose: (id: ReportPeriodId) => void;
  onRange: (range: CustomRangeValues) => void;
}

/** This week / This month / Custom (canvas "Reports"); a custom range shows from–to fields. */
export function PeriodPicker({ period, onChoose, onRange }: PeriodPickerProps) {
  return (
    <div className="flex flex-col items-end gap-2 max-app:items-stretch print:hidden">
      <ChoicePills
        label={COPY.periodLabel}
        choices={CHOICES}
        value={period.id}
        onChange={onChoose}
        className="rounded-pill bg-card p-1 shadow-card"
      />
      {period.id === 'custom' && <CustomRange period={period} onApply={onRange} />}
    </div>
  );
}
