'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { DEFAULT_END_FIELD, DEFAULT_START_FIELD } from '@/lib/domain';
import { notify } from '@/lib/notify';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useAzureDevOpsConnection } from '../hooks/use-azure-devops-connection';
import { useSyncNow } from '../hooks/use-sync-now';
import {
  type ConnectionFormInput,
  connectionFormSchema,
  type ConnectionFormValues,
} from '../schema/connection-form-schema';
import { TestAndSave } from './connection-message';

const COPY = SETTINGS_COPY.connectionForm;
const HERO_CONTROL = controlClass('hero');

/** What a test proved: the address, project, date fields and token it was run with. */
const testedKey = (
  v: Pick<ConnectionFormInput, 'organizationUrl' | 'project' | 'startField' | 'endField' | 'token'>,
) => [v.organizationUrl, v.project, v.startField, v.endField, v.token].join('\n');

interface ConnectionFormProps {
  teamId: string;
  /** Shown when there is a connection to go back to. */
  onCancel?: () => void;
}

/**
 * The Azure DevOps setup form (canvas "Settings", setup state): organisation URL, project, date fields,
 * token and its expiry date. **Test connection** must pass for exactly these values before **Save & sync**
 * is enabled.
 */
export function ConnectionForm({ teamId, onCancel }: ConnectionFormProps) {
  const { test, save } = useAzureDevOpsConnection();
  const sync = useSyncNow();
  const [tested, setTested] = useState<string | null>(null);
  const form = useForm<ConnectionFormInput, unknown, ConnectionFormValues>({
    resolver: zodResolver(connectionFormSchema),
    defaultValues: {
      organizationUrl: '',
      project: '',
      startField: DEFAULT_START_FIELD,
      endField: DEFAULT_END_FIELD,
      token: '',
      tokenExpiresOn: '',
    },
  });
  const { errors } = form.formState;
  const isTested = tested !== null && tested === testedKey(form.watch());

  const runTest = async () => {
    const valid = await form.trigger(['organizationUrl', 'project', 'startField', 'endField', 'token']);
    if (!valid) return;
    const { tokenExpiresOn: _expiry, ...values } = form.getValues();
    test.mutate({ ...values, teamId }, { onSuccess: () => setTested(testedKey(values)) });
  };
  const submit = form.handleSubmit((values) =>
    save.mutate(
      { ...values, teamId },
      {
        onSuccess: () => {
          void notify.success(COPY.saved);
          sync.mutate(undefined);
        },
      },
    ),
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={COPY.save}
      className="flex animate-card-in flex-col gap-2.5"
    >
      <Field label={COPY.organizationUrl} tone="hero" error={errors.organizationUrl?.message}>
        <input
          className={HERO_CONTROL}
          placeholder="https://dev.azure.com/…"
          autoComplete="url"
          {...form.register('organizationUrl')}
        />
      </Field>
      <Field label={COPY.project} tone="hero" error={errors.project?.message}>
        <input className={HERO_CONTROL} autoComplete="off" {...form.register('project')} />
      </Field>
      <div className="grid grid-cols-2 gap-2">
        <Field label={COPY.startField} tone="hero" error={errors.startField?.message}>
          <input className={HERO_CONTROL} autoComplete="off" {...form.register('startField')} />
        </Field>
        <Field label={COPY.endField} tone="hero" error={errors.endField?.message}>
          <input className={HERO_CONTROL} autoComplete="off" {...form.register('endField')} />
        </Field>
      </div>
      <p className="-mt-1 text-[11px] text-hero-muted">{COPY.dateFieldsHint}</p>
      <Field label={COPY.token} tone="hero" hint={COPY.tokenHint} error={errors.token?.message}>
        <input
          type="password"
          className={HERO_CONTROL}
          placeholder={COPY.tokenPlaceholder}
          autoComplete="off"
          {...form.register('token')}
        />
      </Field>
      <Field
        label={COPY.tokenExpiresOn}
        tone="hero"
        hint={COPY.expiryHint}
        error={errors.tokenExpiresOn?.message}
      >
        <input type="date" className={HERO_CONTROL} {...form.register('tokenExpiresOn')} />
      </Field>
      <TestAndSave
        test={test}
        save={save}
        isTested={isTested}
        saveLabel={COPY.save}
        onTest={() => void runTest()}
      />
      {onCancel && (
        <button type="button" onClick={onCancel} className="h-11 text-xs text-hero-muted">
          {COPY.cancel}
        </button>
      )}
    </form>
  );
}
