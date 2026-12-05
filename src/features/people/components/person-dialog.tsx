'use client';

import { useId } from 'react';
import { type Control, Controller, type FieldErrors, useForm, type UseFormRegister } from 'react-hook-form';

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
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/notify';

import { PEOPLE_COPY } from '../constants/people-copy';
import { useCreatePerson, useUpdatePerson } from '../hooks/use-person-mutations';
import {
  ADD_PERSON_DEFAULTS,
  type AddPersonFormValues,
  personFormDefaults,
  personFormSchema,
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

function ActiveSwitchField({ control }: { control: Control<AddPersonFormValues> }) {
  const switchId = useId();
  return (
    <Controller
      control={control}
      name="isActive"
      render={({ field }) => (
        <label
          htmlFor={switchId}
          className="flex min-h-11 items-center justify-between gap-3 rounded-control border border-border px-3 py-2 text-sm"
        >
          <span className="flex flex-col">
            <span>{COPY.isActive}</span>
            <span className="text-xs text-muted-foreground">{COPY.isActiveHint}</span>
          </span>
          <Switch id={switchId} checked={field.value} onCheckedChange={field.onChange} />
        </label>
      )}
    />
  );
}

interface PersonFieldsProps {
  register: UseFormRegister<AddPersonFormValues>;
  control: Control<AddPersonFormValues>;
  errors: FieldErrors<AddPersonFormValues>;
  isEdit: boolean;
}

function PersonFormFields({ register, control, errors, isEdit }: PersonFieldsProps) {
  return (
    <>
      <FormField
        label={COPY.name}
        autoComplete="off"
        error={errors.name?.message}
        {...register('name')}
      />
      <FormField
        label={COPY.adoIdentity}
        type="email"
        autoComplete="email"
        hint={COPY.adoIdentityHint}
        error={errors.adoIdentity?.message}
        {...register('adoIdentity')}
      />
      <FormField label={COPY.email} type="email" error={errors.email?.message} {...register('email')} />
      <FormField label={COPY.role} error={errors.role?.message} {...register('role')} />
      <FormField label={COPY.skills} error={errors.skills?.message} {...register('skills')} />
      <FormField
        label={COPY.capacity}
        type="number"
        inputMode="numeric"
        hint={COPY.capacityHint}
        error={errors.capacityPct?.message}
        {...register('capacityPct', { valueAsNumber: true })}
      />
      {isEdit && <ActiveSwitchField control={control} />}
    </>
  );
}

/**
 * Add / Edit person dialog (react-hook-form + `addPersonFormSchema`). Loaded on first open, so the form
 * library and zod stay out of the page's first-load JS.
 */
export default function PersonDialog({ open, person, onOpenChange }: PersonDialogProps) {
  const labels = person ? DIALOG_LABELS.edit : DIALOG_LABELS.add;
  const create = useCreatePerson();
  const update = useUpdatePerson();
  const requireAdoIdentity = !person || Boolean(person.adoIdentity ?? person.email);
  const form = useForm<AddPersonFormValues>({
    resolver: zodResolver(personFormSchema(requireAdoIdentity)),
    defaultValues: person ? personFormDefaults(person) : ADD_PERSON_DEFAULTS,
  });

  const closeCleanly = () => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    onOpenChange(false);
  };

  const submit = form.handleSubmit(async (values) => {
    const request = person
      ? update.mutateAsync(toUpdatePersonInput(person.id, values))
      : create.mutateAsync(toCreatePersonInput(values));
    await request.then(
      () => {
        void notify.success(labels.success);
        form.reset();
        closeCleanly();
      },
      () => undefined, // The mutation already toasts the error; the dialog stays open to retry.
    );
  });

  return (
    <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : closeCleanly())}>
      <DialogContent
        showCloseButton={false}
        onCloseAutoFocus={(e) => e.preventDefault()}
        className="max-h-dvh overflow-y-auto rounded-card-mobile bg-card app:rounded-card"
      >
        <DialogHeader>
          <DialogTitle>{labels.title}</DialogTitle>
          <DialogDescription>{labels.description}</DialogDescription>
        </DialogHeader>
        <form noValidate onSubmit={(e) => void submit(e)} className="flex flex-col gap-3">
          <PersonFormFields
            register={form.register}
            control={form.control}
            errors={form.formState.errors}
            isEdit={Boolean(person)}
          />
          <DialogFooter className="mt-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 rounded-pill px-5"
              onClick={closeCleanly}
            >
              {COPY.cancel}
            </Button>
            <Button
              type="submit"
              className="min-h-11 rounded-pill px-5"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? labels.saving : labels.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
