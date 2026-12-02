'use client';

import { Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import Link from 'next/link';

import { ChoicePills } from '@/components/choice-pills';
import { controlClass, Field } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { notify } from '@/lib/notify';

import { IMPORT_COPY } from '../constants/import-copy';
import { useConfirmImport, usePreviewImport } from '../hooks/use-import-mutations';
import { importFormSchema, type ImportFormValues, toUploadForm } from '../schema/import-form-schema';
import { IMPORT_KINDS } from '../schema/import-schema';
import { ImportPreview } from './import-preview';

const COPY = IMPORT_COPY;
const KIND_CHOICES = IMPORT_KINDS.map((k) => ({ value: k, label: COPY.kinds[k] }));
const UNIT_CHOICES = [
  { value: 'hours', label: COPY.units.hours },
  { value: 'days', label: COPY.units.days },
] as const;

/**
 * Import (Settings → Import): choose the Excel tracker or an Azure DevOps CSV, see the preview with every
 * problem, then Confirm. Files over 5 MB are refused before they are uploaded.
 */
export function ImportScreen() {
  const preview = usePreviewImport();
  const confirm = useConfirmImport();
  const form = useForm<ImportFormValues>({
    resolver: zodResolver(importFormSchema),
    defaultValues: { kind: 'excel', files: null, includeAssignments: false, effortUnit: 'hours' },
  });
  const kind = form.watch('kind');
  const { errors } = form.formState;

  const upload = form.handleSubmit((values) => preview.mutate(toUploadForm(values)));
  const commit = () => {
    if (!preview.data) return;
    confirm.mutate(
      { previewId: preview.data.previewId },
      {
        onSuccess: (result) => {
          void notify.success(COPY.done(result.created, result.updated));
          preview.reset();
          form.reset();
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-4">
      <div>
        <Link
          href="/settings"
          className="inline-flex min-h-11 items-center text-[13px] text-muted-foreground hover:text-foreground"
        >
          {COPY.back}
        </Link>
        <h1 className="text-[26px] font-normal tracking-tight app:text-[34px]">{COPY.title}</h1>
        <p className="mt-1 max-w-2xl text-[13px] text-muted-foreground">{COPY.intro}</p>
      </div>
      {confirm.data && !preview.data && (
        <p role="status" className="flex flex-wrap items-center gap-3 text-sm">
          {COPY.done(confirm.data.created, confirm.data.updated)}
          <Link href="/people" className="inline-flex min-h-11 items-center underline underline-offset-4">
            {COPY.openPeople}
          </Link>
        </p>
      )}
      {preview.data ? (
        <ImportPreview
          result={preview.data}
          confirming={confirm.isPending}
          onConfirm={commit}
          onCancel={() => preview.reset()}
        />
      ) : (
        <PanelCard title={COPY.kind} index={0} className="max-w-2xl">
          <form onSubmit={upload} noValidate aria-label={COPY.title} className="flex flex-col gap-4">
            <Controller
              control={form.control}
              name="kind"
              render={({ field }) => (
                <ChoicePills
                  label={COPY.kind}
                  choices={KIND_CHOICES}
                  value={field.value}
                  onChange={field.onChange}
                />
              )}
            />
            <Field label={COPY.file} hint={COPY.fileHint[kind]} error={errors.files?.message}>
              <input
                type="file"
                accept={kind === 'excel' ? '.xlsx' : '.csv,text/csv'}
                className={`${controlClass()} py-2.5 file:mr-3 file:rounded-pill file:border-0 file:bg-muted file:px-3`}
                {...form.register('files')}
              />
            </Field>
            {kind === 'excel' ? (
              <Controller
                control={form.control}
                name="includeAssignments"
                render={({ field }) => (
                  <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
                    {COPY.includeAssignments}
                    <Switch checked={field.value} onCheckedChange={field.onChange} />
                  </label>
                )}
              />
            ) : (
              <Controller
                control={form.control}
                name="effortUnit"
                render={({ field }) => (
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[11px] text-muted-foreground">{COPY.effortUnit}</span>
                    <ChoicePills
                      label={COPY.effortUnit}
                      choices={UNIT_CHOICES}
                      value={field.value}
                      onChange={field.onChange}
                    />
                  </div>
                )}
              />
            )}
            {preview.error && (
              <p role="alert" className="text-sm text-over">
                {preview.error.message}
              </p>
            )}
            <Button type="submit" disabled={preview.isPending} className="h-11 self-start rounded-pill px-5">
              {preview.isPending ? COPY.previewing : COPY.preview}
            </Button>
          </form>
        </PanelCard>
      )}
    </div>
  );
}
