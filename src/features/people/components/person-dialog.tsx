'use client';

import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { FormField } from '@/components/form-field';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { notify } from '@/lib/notify';

import { PEOPLE_COPY } from '../constants/people-copy';
import { useCreatePerson, useUpdatePerson } from '../hooks/use-person-mutations';
import {
  ADD_PERSON_DEFAULTS,
  addPersonFormSchema,
  type AddPersonFormValues,
  personFormDefaults,
  toCreatePersonInput,
  toUpdatePersonInput,
} from '../schema/person-schema';
import type { PersonRow } from '../types/people-view';

const COPY = PEOPLE_COPY.form;

const DIALOG_LABELS = {
  add: {
    title: COPY.title,
    description: COPY.description,
    save: COPY.save,
    saving: COPY.saving,
    success: PEOPLE_COPY.added,
  },
  edit: {
    title: COPY.editTitle,
    description: COPY.editDescription,
    save: COPY.saveEdit,
    saving: COPY.savingEdit,
    success: PEOPLE_COPY.updated,
  },
} as const;

interface PersonDialogProps {
  open: boolean;
  person: PersonRow | null;
  onOpenChange: (open: boolean) => void;
}

/**
 * Add / Edit person dialog (react-hook-form + `addPersonFormSchema`). Loaded on first open, so the form
 * library and zod stay out of the page's first-load JS.
 */
export default function PersonDialog({ open, person, onOpenChange }: PersonDialogProps) {
  const labels = person ? DIALOG_LABELS.edit : DIALOG_LABELS.add;
  const create = useCreatePerson();
  const update = useUpdatePerson();
  const form = useForm<AddPersonFormValues>({
    resolver: zodResolver(addPersonFormSchema),
    defaultValues: person ? personFormDefaults(person) : ADD_PERSON_DEFAULTS,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    const request = person
      ? update.mutateAsync(toUpdatePersonInput(person.id, values))
      : create.mutateAsync(toCreatePersonInput(values));
    await request.then(
      () => {
        void notify.success(labels.success);
        form.reset();
        onOpenChange(false);
      },
      () => undefined, // The mutation already toasts the error; the dialog stays open to retry.
    );
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent showCloseButton={false} className="rounded-card-mobile bg-card app:rounded-card">
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <FormField
            label={COPY.name}
            autoComplete="off"
            error={errors.name?.message}
            {...form.register('name')}
          />
          <FormField
            label={COPY.adoIdentity}
            type="email"
            autoComplete="email"
            hint={COPY.adoIdentityHint}
            error={errors.adoIdentity?.message}
            {...form.register('adoIdentity')}
          />
          <FormField
            label={COPY.email}
            type="email"
            error={errors.email?.message}
            {...form.register('email')}
          />
          <FormField label={COPY.role} error={errors.role?.message} {...form.register('role')} />
          <FormField label={COPY.skills} error={errors.skills?.message} {...form.register('skills')} />
          <FormField
            label={COPY.capacity}
            type="number"
            inputMode="numeric"
            hint={COPY.capacityHint}
            error={errors.capacityPct?.message}
            {...form.register('capacityPct', { valueAsNumber: true })}
          />
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              className="h-11 rounded-pill px-5"
              onClick={() => onOpenChange(false)}
            >
              {COPY.cancel}
            </Button>
            <Button type="submit" className="h-11 rounded-pill px-5" disabled={isSubmitting}>
              {isSubmitting ? labels.saving : labels.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
