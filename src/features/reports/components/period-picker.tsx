'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { ChoicePills } from '@/components/choice-pills';
import { controlClass, Field } from '@/components/form-field';
import { Button } from '@/components/ui/button';

import { REPORTS_COPY } from '../constants/reports-copy';
import { customRangeSchema, type CustomRangeValues } from '../schema/custom-range-schema';
import type { ReportPeriod, ReportPeriodId } from '../utils/report-display';

const COPY = REPORTS_COPY;
const CHOICES = [
  { value: 'week', label: COPY.periods.week },
  { value: 'month', label: COPY.periods.month },
  { value: 'custom', label: COPY.periods.custom },
] as const;

function CustomRange({
  period,
  onApply,
}: {
  period: ReportPeriod;
  onApply: (range: CustomRangeValues) => void;
}) {
  const form = useForm<CustomRangeValues>({
    resolver: zodResolver(customRangeSchema),
    values: { from: period.from, to: period.to },
  });
  const { errors } = form.formState;

  return (
    <form onSubmit={form.handleSubmit(onApply)} noValidate className="flex flex-wrap items-end gap-2">
      <Field label={COPY.custom.from} error={errors.from?.message}>
        <input type="date" className={controlClass()} {...form.register('from')} />
      </Field>
      <Field label={COPY.custom.to} error={errors.to?.message}>
        <input type="date" className={controlClass()} {...form.register('to')} />
      </Field>
      <Button type="submit" className="h-11 rounded-pill px-5">
        {COPY.custom.apply}
      </Button>
    </form>
  );
}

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
