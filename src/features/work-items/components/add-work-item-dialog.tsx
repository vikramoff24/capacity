'use client';

import { useId } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { FormField } from '@/components/form-field';
import { controlClass, Field } from '@/components/labelled-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { notify } from '@/lib/notify';

import { WORK_ITEMS_COPY } from '../constants/work-items-copy';
import { useCreateWorkItem, useSetAllocation } from '../hooks/use-work-item-mutations';
import {
  ADD_WORK_ITEM_DEFAULTS,
  addWorkItemFormSchema,
  type AddWorkItemFormValues,
  emptyAsNull,
  toCreateWorkItemInput,
} from '../schema/work-item-form-schema';
import type { WorkItemsView } from '../types/work-items-view';

const COPY = WORK_ITEMS_COPY.addForm;
const TOUCH_INPUT = '[&_input]:min-h-11';

interface AddWorkItemDialogProps {
  open: boolean;
  people: WorkItemsView['people'];
  onOpenChange: (open: boolean) => void;
}

/** Modal form to create a manual work item and optionally assign a team member. */
export default function AddWorkItemDialog({ open, people, onOpenChange }: AddWorkItemDialogProps) {
  const notesId = useId();
  const create = useCreateWorkItem();
  const allocate = useSetAllocation();
  const form = useForm<AddWorkItemFormValues>({
    resolver: zodResolver(addWorkItemFormSchema),
    defaultValues: ADD_WORK_ITEM_DEFAULTS,
  });
  const { errors, isSubmitting } = form.formState;
  const selectedPerson = form.watch('personId');

  const closeCleanly = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onOpenChange(false);
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const created = await create.mutateAsync(toCreateWorkItemInput(values));
      if (values.personId !== '') {
        await allocate.mutateAsync({
          workItemId: created.id,
          personId: values.personId,
          pinnedPct: values.pinnedPct,
        });
      }
      void notify.success(COPY.created);
      form.reset(ADD_WORK_ITEM_DEFAULTS);
      closeCleanly();
    } catch {
      // Mutation hook toasts the error; keep dialog open unless creation already ran.
    }
  });

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : closeCleanly())}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="max-h-dvh overflow-y-auto rounded-card-mobile bg-card app:rounded-card"
      >
        <DialogHeader>
          <DialogTitle>{COPY.title}</DialogTitle>
          <DialogDescription>{COPY.description}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <FormField
            label={COPY.itemTitle}
            autoComplete="off"
            className={TOUCH_INPUT}
            error={errors.title?.message}
            {...form.register('title')}
          />
          <Field label={COPY.assignee}>
            <select className={controlClass()} {...form.register('personId')}>
              <option value="">{COPY.unassigned}</option>
              {people.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name}
                </option>
              ))}
            </select>
          </Field>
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
          <div className="grid grid-cols-2 gap-2">
            <FormField
              label={COPY.estimate}
              type="number"
              inputMode="decimal"
              step="0.5"
              className={TOUCH_INPUT}
              error={errors.estimateDays?.message}
              {...form.register('estimateDays', { setValueAs: emptyAsNull })}
            />
            <FormField
              label={COPY.share}
              type="number"
              inputMode="numeric"
              disabled={selectedPerson === ''}
              hint={selectedPerson === '' ? COPY.shareDisabledHint : COPY.shareHint}
              className={TOUCH_INPUT}
              error={errors.pinnedPct?.message}
              {...form.register('pinnedPct', { setValueAs: emptyAsNull })}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={notesId}>{COPY.notes}</Label>
            <textarea
              id={notesId}
              rows={3}
              className="rounded-control border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
              {...form.register('notes')}
            />
          </div>
          <DialogFooter className="mt-2">
            <Button type="button" variant="outline" className="min-h-11 rounded-pill px-5" onClick={closeCleanly}>
              {COPY.cancel}
            </Button>
            <Button type="submit" className="min-h-11 rounded-pill px-5" disabled={isSubmitting}>
              {isSubmitting ? COPY.submitting : COPY.submit}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
