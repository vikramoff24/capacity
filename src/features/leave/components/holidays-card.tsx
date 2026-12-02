'use client';

import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { formatDay, formatWeekday } from '@/lib/format';
import { notify } from '@/lib/notify';

import { LEAVE_COPY } from '../constants/leave-copy';
import { useCreateHoliday } from '../hooks/use-leave-mutations';
import { addHolidayFormSchema, type AddHolidayFormValues } from '../schema/add-leave-form-schema';
import type { LeaveView } from '../types/leave-view';

const COPY = LEAVE_COPY.holidays;

function AddHolidayForm({ defaultDate, onDone }: { defaultDate: string; onDone: () => void }) {
  const create = useCreateHoliday();
  const form = useForm<AddHolidayFormValues>({
    resolver: zodResolver(addHolidayFormSchema),
    defaultValues: { name: '', date: defaultDate, half: false },
  });
  const { errors } = form.formState;
  const submit = form.handleSubmit((values) =>
    create.mutate(values, {
      onSuccess: () => {
        void notify.success(COPY.saved);
        onDone();
      },
    }),
  );

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-3 border-t border-border pt-3">
      <Field label={COPY.name} error={errors.name?.message}>
        <input className={controlClass()} autoComplete="off" {...form.register('name')} />
      </Field>
      <Field label={COPY.date} error={errors.date?.message}>
        <input type="date" className={controlClass()} {...form.register('date')} />
      </Field>
      <Controller
        control={form.control}
        name="half"
        render={({ field }) => (
          <label className="flex min-h-11 items-center justify-between text-sm">
            {COPY.half}
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <div className="flex gap-2">
        <Button type="submit" className="h-11 flex-1 rounded-pill" disabled={create.isPending}>
          {COPY.save}
        </Button>
        <Button type="button" variant="ghost" className="h-11 rounded-pill" onClick={onDone}>
          {COPY.cancel}
        </Button>
      </div>
    </form>
  );
}

/** "Holidays" (canvas "Leave"): the month's holidays and "+ Add holiday" (a holiday changes every figure). */
export function HolidaysCard({
  view,
  index,
  className,
}: {
  view: LeaveView;
  index?: number;
  className?: string;
}) {
  const [adding, setAdding] = useState(false);
  const year = Number(view.month.slice(0, 4));
  const firstDay = view.days[0]?.date ?? view.today;

  return (
    <PanelCard title={COPY.title} index={index} className={className}>
      {view.holidays.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.empty}</p>
      ) : (
        <ul>
          {view.holidays.map((h) => (
            <li key={h.date} className="flex justify-between gap-3 border-t border-border py-2.5 text-sm">
              <span>{h.name}</span>
              <span className="text-muted-foreground">
                {formatWeekday(h.date)} {formatDay(h.date, year)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <AddHolidayForm
          defaultDate={view.month === view.today.slice(0, 7) ? view.today : firstDay}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="min-h-11 w-full rounded-control border border-dashed border-muted-foreground text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COPY.add}
        </button>
      )}
    </PanelCard>
  );
}
