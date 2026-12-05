'use client';

import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { ChoicePills } from '@/components/choice-pills';
import { controlClass, Field } from '@/components/labelled-field';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/notify';

import { LEAVE_COPY, LEAVE_TYPES } from '../constants/leave-copy';
import { useLeaveImpact } from '../hooks/use-leave-impact';
import { useCreateLeave } from '../hooks/use-leave-mutations';
import { addLeaveFormSchema, type AddLeaveFormValues } from '../schema/add-leave-form-schema';
import type { LeaveView } from '../types/leave-view';
import { impactText } from '../utils/leave-display';

const COPY = LEAVE_COPY.form;
const TYPE_CHOICES = LEAVE_TYPES.map((t) => ({ value: t, label: t }));
const STATUS_CHOICES = [
  { value: 'approved', label: COPY.statuses.approved },
  { value: 'pending', label: COPY.statuses.pending },
] as const;

/** The impact line: what the draft would do, from the server's `itemHealth` (canvas "Add leave"). */
function ImpactLine({ view, values }: { view: LeaveView; values: AddLeaveFormValues }) {
  const valid = view.people.length > 0 && addLeaveFormSchema.safeParse(values).success;
  const draft = valid
    ? {
        personId: values.personId,
        from: values.from,
        to: values.to,
        halfLast: values.halfLast,
        status: values.status,
      }
    : null;
  const impact = useLeaveImpact(draft);
  const name = view.people.find((p) => p.id === values.personId)?.name ?? '';
  const text = impact.isSuccess
    ? impactText({ name, status: values.status }, impact.data, Number(view.month.slice(0, 4)))
    : impact.isError
      ? COPY.impactError
      : draft
        ? COPY.impactLoading
        : '';

  return (
    <p aria-live="polite" className="min-h-9 text-xs leading-normal text-hero-muted">
      {text}
    </p>
  );
}

interface AddLeaveFormProps {
  view: LeaveView;
  /** Called after the leave is saved (the phone sheet closes). */
  onSaved?: () => void;
}

/** "Add leave" (canvas "Leave"): person, type, dates, half day, status and the impact line. */
export function AddLeaveForm({ view, onSaved }: AddLeaveFormProps) {
  const create = useCreateLeave();
  const day = view.month === view.today.slice(0, 7) ? view.today : (view.days[0]?.date ?? view.today);
  const defaults: AddLeaveFormValues = {
    personId: view.people[0]?.id ?? '',
    type: 'Annual',
    from: day,
    to: day,
    halfLast: false,
    status: 'approved',
  };
  const form = useForm<AddLeaveFormValues>({
    resolver: zodResolver(addLeaveFormSchema),
    defaultValues: defaults,
  });
  const values = form.watch();
  const { errors } = form.formState;

  const submit = form.handleSubmit((v) =>
    create.mutate(
      {
        personId: v.personId,
        from: v.from,
        to: v.to,
        halfFirst: false,
        halfLast: v.halfLast,
        type: v.type,
        status: v.status,
        note: null,
      },
      {
        onSuccess: () => {
          void notify.success(COPY.saved);
          form.reset(defaults);
          onSaved?.();
        },
      },
    ),
  );

  return (
    <form onSubmit={submit} noValidate aria-label={COPY.title} className="flex flex-col gap-3">
      <Field label={COPY.person} tone="hero" error={errors.personId?.message}>
        <select className={controlClass('hero')} {...form.register('personId')}>
          {view.people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Controller
        control={form.control}
        name="type"
        render={({ field }) => (
          <ChoicePills
            label={COPY.type}
            tone="hero"
            choices={TYPE_CHOICES}
            value={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <div className="grid grid-cols-2 gap-2">
        <Field label={COPY.from} tone="hero" error={errors.from?.message}>
          <input type="date" className={controlClass('hero')} {...form.register('from')} />
        </Field>
        <Field label={COPY.to} tone="hero" error={errors.to?.message}>
          <input type="date" className={controlClass('hero')} {...form.register('to')} />
        </Field>
      </div>
      <Controller
        control={form.control}
        name="halfLast"
        render={({ field }) => (
          <label className="flex min-h-11 items-center justify-between text-sm">
            {COPY.halfLast}
            <Switch checked={field.value} onCheckedChange={field.onChange} />
          </label>
        )}
      />
      <Controller
        control={form.control}
        name="status"
        render={({ field }) => (
          <ChoicePills
            label={COPY.status}
            tone="hero"
            choices={STATUS_CHOICES}
            value={field.value}
            onChange={field.onChange}
            className="grid grid-cols-2"
          />
        )}
      />
      <ImpactLine view={view} values={values} />
      <Button
        type="submit"
        disabled={create.isPending}
        className="h-12 rounded-pill bg-brand text-brand-foreground hover:bg-brand/90"
      >
        {create.isPending ? COPY.saving : COPY.save}
      </Button>
    </form>
  );
}
