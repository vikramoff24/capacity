'use client';

import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/notify';

import { LEAVE_COPY } from '../constants/leave-copy';
import { useCreateHoliday, useUpdateHoliday } from '../hooks/use-leave-mutations';
import { addHolidayFormSchema, type AddHolidayFormValues } from '../schema/add-leave-form-schema';

const COPY = LEAVE_COPY.holidays;

interface HolidayFormProps {
  defaultDate: string;
  initial?: { date: string; name: string; half: boolean };
  onDone: () => void;
}

/** Shared Add / Edit holiday form inside `HolidaysCard`. */
export function HolidayForm({ defaultDate, initial, onDone }: HolidayFormProps) {
  const create = useCreateHoliday();
  const update = useUpdateHoliday();
  const isPending = create.isPending || update.isPending;
  const form = useForm<AddHolidayFormValues>({
    resolver: zodResolver(addHolidayFormSchema),
    defaultValues: initial ?? { name: '', date: defaultDate, half: false },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    if (initial) {
      update.mutate(
        { originalDate: initial.date, ...values },
        {
          onSuccess: () => {
            void notify.success(COPY.updated);
            onDone();
          },
        },
      );
      return;
    }
    create.mutate(values, {
      onSuccess: () => {
        void notify.success(COPY.saved);
        onDone();
      },
    });
  });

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
        <Button type="submit" className="min-h-11 flex-1 rounded-pill" disabled={isPending}>
          {COPY.save}
        </Button>
        <Button type="button" variant="ghost" className="min-h-11 rounded-pill" onClick={onDone}>
          {COPY.cancel}
        </Button>
      </div>
    </form>
  );
}
