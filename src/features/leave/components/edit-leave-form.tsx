'use client';

import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { ChoicePills } from '@/components/choice-pills';
import { controlClass, Field } from '@/components/labelled-field';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/notify';

import { LEAVE_COPY, LEAVE_TYPES } from '../constants/leave-copy';
import { useUpdateLeave } from '../hooks/use-leave-mutations';
import { editLeaveFormSchema, type EditLeaveFormValues } from '../schema/add-leave-form-schema';
import type { LeaveRow } from '../types/leave-view';

const REG_COPY = LEAVE_COPY.register;
const FORM_COPY = LEAVE_COPY.form;

const STATUS_CHOICES = [
  { value: 'approved', label: FORM_COPY.statuses.approved },
  { value: 'pending', label: FORM_COPY.statuses.pending },
] as const;

/** Inline editor for an existing leave record in `LeaveRegister`. */
export function EditLeaveForm({ leave, onDone }: { leave: LeaveRow; onDone: () => void }) {
  const update = useUpdateLeave();
  const typeValues = LEAVE_TYPES.some((t) => t === leave.type) ? LEAVE_TYPES : [leave.type, ...LEAVE_TYPES];
  const typeChoices = typeValues.map((t) => ({ value: t, label: t }));
  const form = useForm<EditLeaveFormValues>({
    resolver: zodResolver(editLeaveFormSchema),
    defaultValues: {
      type: leave.type,
      from: leave.from,
      to: leave.to,
      halfLast: leave.halfLast,
      status: leave.status === 'pending' ? 'pending' : 'approved',
    },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) =>
    update.mutate(
      { id: leave.id, ...values },
      {
        onSuccess: () => {
          void notify.success(REG_COPY.updated);
          onDone();
        },
      },
    ),
  );

  return (
    <form onSubmit={submit} noValidate className="mt-2 flex flex-col gap-3 border-t border-border pt-3">
      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <ChoicePills label={FORM_COPY.type} choices={typeChoices} value={field.value} onChange={field.onChange} />
        )}
      />
      <div className="grid grid-cols-2 gap-2">
        <Field label={FORM_COPY.from} error={errors.from?.message}>
          <input type="date" className={controlClass()} {...form.register('from')} />
        </Field>
        <Field label={FORM_COPY.to} error={errors.to?.message}>
          <input type="date" className={controlClass()} {...form.register('to')} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="halfLast"
        render={({ field }) => (
          <label className="flex min-h-11 items-center justify-between text-sm">
            {FORM_COPY.halfLast}
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <ChoicePills
            label={FORM_COPY.status}
            choices={STATUS_CHOICES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className="flex gap-2">
        <Button type="submit" className="min-h-11 flex-1 rounded-pill" disabled={update.isPending}>
          {update.isPending ? REG_COPY.savingEdit : REG_COPY.saveEdit}
        </Button>
        <Button type="button" variant="ghost" className="min-h-11 rounded-pill" onClick={onDone}>
          {REG_COPY.cancel}
        </Button>
      </div>
    </form>
  );
}
