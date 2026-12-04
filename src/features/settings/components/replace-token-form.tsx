'use client';

import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { notify } from '@/lib/notify';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useAzureDevOpsConnection } from '../hooks/use-azure-devops-connection';
import { useSyncNow } from '../hooks/use-sync-now';
import { replaceTokenFormSchema, type ReplaceTokenFormValues } from '../schema/connection-form-schema';
import type { ConnectionView } from '../types/settings-view';
import { TestAndSave } from './connection-message';

const COPY = SETTINGS_COPY.connectionForm;
const HERO_CONTROL = controlClass('hero');

interface ReplaceTokenFormProps {
  teamId: string;
  connection: ConnectionView;
  onDone: () => void;
}

/**
 * Replace token (canvas "Settings" → Replace token, and the mobile sheet): a new token and its expiry date,
 * tested against the saved organisation, project and date fields before **Save**. The old token is never shown.
 */
export function ReplaceTokenForm({ teamId, connection, onDone }: ReplaceTokenFormProps) {
  const { test, replaceToken } = useAzureDevOpsConnection();
  const sync = useSyncNow();
  const [testedToken, setTestedToken] = useState<string | null>(null);
  const form = useForm<ReplaceTokenFormValues>({
    resolver: zodResolver(replaceTokenFormSchema),
    defaultValues: { token: '', tokenExpiresOn: '' },
  });
  const { errors } = form.formState;
  const isTested = testedToken !== null && testedToken === form.watch('token');

  const runTest = async () => {
    if (!(await form.trigger('token'))) return;
    const token = form.getValues('token');
    const { organizationUrl, project, startField, endField } = connection;
    test.mutate(
      { teamId, organizationUrl, project, startField, endField, token },
      { onSuccess: () => setTestedToken(token) },
    );
  };
  const submit = form.handleSubmit((values) =>
    replaceToken.mutate(
      { ...values, teamId },
      {
        onSuccess: () => {
          void notify.success(COPY.tokenReplaced);
          sync.mutate(undefined);
          onDone();
        },
      },
    ),
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-label={SETTINGS_COPY.ado.replaceToken}
      className="flex animate-card-in flex-col gap-2.5"
    >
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
        save={replaceToken}
        isTested={isTested}
        saveLabel={COPY.saveToken}
        onTest={() => void runTest()}
      />
      <button type="button" onClick={onDone} className="h-11 text-xs text-hero-muted">
        {COPY.cancel}
      </button>
    </form>
  );
}
