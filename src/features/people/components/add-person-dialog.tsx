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
import { useCreatePerson } from '../hooks/use-person-mutations';
import {
  ADD_PERSON_DEFAULTS,
  addPersonFormSchema,
  type AddPersonFormValues,
  toCreatePersonInput,
} from '../schema/person-schema';

const COPY = PEOPLE_COPY.form;

interface AddPersonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Add person (react-hook-form + `addPersonFormSchema`). Loaded on first open, so the form library and zod stay
 * out of the page's first-load JS. On success the dialog closes, People refreshes and a toast says what next.
 */
export default function AddPersonDialog({ open, onOpenChange }: AddPersonDialogProps) {
  const create = useCreatePerson();
  const form = useForm<AddPersonFormValues>({
    resolver: zodResolver(addPersonFormSchema),
    defaultValues: ADD_PERSON_DEFAULTS,
  });
  const { errors, isSubmitting } = form.formState;

  const submit = form.handleSubmit(async (values) => {
    await create.mutateAsync(toCreatePersonInput(values)).then(
      () => {
        void notify.success(PEOPLE_COPY.added);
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
          <DialogTitle>{COPY.title}</DialogTitle>
          <DialogDescription>{COPY.description}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <FormField
            label={COPY.name}
            autoComplete="off"
            error={errors.name?.message}
            {...form.register('name')}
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
              {isSubmitting ? COPY.saving : COPY.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
