'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { Button } from '@/components/ui/button';

import { REPORTS_COPY } from '../constants/reports-copy';
import { customRangeSchema, type CustomRangeValues } from '../schema/custom-range-schema';
import type { ReportPeriod } from '../utils/report-display';

const COPY = REPORTS_COPY;

/** The custom from–to form (react-hook-form, loaded only once "Custom" is chosen). */
export function CustomRange({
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
