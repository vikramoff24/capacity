'use client';

import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { notify } from '@/lib/notify';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { useSaveWorkItemDetails } from '../hooks/use-work-item-mutations';
import {
  emptyAsNull,
  workItemDetailsPayload,
  workItemFormDefaults,
  workItemFormSchema,
  type WorkItemFormValues,
} from '../schema/work-item-form-schema';
import type { WorkItemRow } from '../types/work-items-view';

const COPY = WORK_ITEMS_COPY.form;
const TOUCH_INPUT = '[&_input]:min-h-11';

/**
 * The panel's Details form (react-hook-form + `workItemFormSchema`), loaded on demand so the form library and
 * zod stay out of first-load JS. Dates show only for manual and Excel items; estimate, notes and each
 * assignee's share stay editable for Azure DevOps items. Changes save atomically in one transaction.
 */
export default function WorkItemDetailsForm({ row }: { row: WorkItemRow }) {
  const notesId = useId();
  const save = useSaveWorkItemDetails();
  const form = useForm<WorkItemFormValues>({
    resolver: zodResolver(workItemFormSchema),
    values: workItemFormDefaults(row),
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const payload = workItemDetailsPayload(row, values);
    try {
      if (payload) await save.mutateAsync(payload);
      void notify.success(COPY.saved);
    } catch {
      // The mutation hook has already shown the error; the values stay in the form to retry.
    }
  });

  return (
    <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
      <h3 className="text-xs font-medium">{COPY.title}</h3>
      {!row.isReadOnly && (
        <div className="grid grid-cols-2 gap-2">
          <FormField
            label={COPY.start}
            type="date"
            className={TOUCH_INPUT}
            error={errors.start?.message}
            {...form.register('start')}
          />
          <FormField
            label={COPY.end}
            type="date"
            className={TOUCH_INPUT}
            error={errors.end?.message}
            {...form.register('end')}
          />
        </div>
      )}
      <FormField
        label={COPY.estimate}
        type="number"
        inputMode="decimal"
        step="0.5"
        className={TOUCH_INPUT}
        error={errors.estimateDays?.message}
        {...form.register('estimateDays', { setValueAs: emptyAsNull })}
      />
      {row.assignees.map((a, i) => (
        <FormField
          key={a.allocationId}
          label={COPY.share(a.name)}
          type="number"
          inputMode="numeric"
          hint={COPY.shareHint}
          className={TOUCH_INPUT}
          error={errors.shares?.[i]?.pinnedPct?.message}
          {...form.register(`shares.${i}.pinnedPct`, { setValueAs: emptyAsNull })}
        />
      ))}
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={notesId}>{COPY.notes}</Label>
        <textarea
          id={notesId}
          rows={3}
          className="rounded-control border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          {...form.register('notes')}
        />
      </div>
      <Button type="submit" variant="outline" className="min-h-11 rounded-pill px-5" disabled={isSubmitting}>
        {isSubmitting ? COPY.saving : COPY.save}
      </Button>
    </form>
  );
}
