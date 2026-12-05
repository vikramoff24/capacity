'use client';

import { useEffect, useState } from 'react';
import { type Control, Controller, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';

import { controlClass, Field } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { Button } from '@/components/ui/button';
import { WorkingWeekPicker } from '@/components/working-week-picker';
import { DEFAULT_TIMEZONE } from '@/lib/domain';
import { detectTimeZone } from '@/lib/timezone';

import {
  canonicalTimeZone,
  HOURS_STEP,
  MAX_HOURS,
  MIN_HOURS,
  ONBOARDING_COPY,
  resolveTimeZoneOptions,
} from '../constants/onboarding-copy';
import { type FirstTeamDestination, useCreateFirstTeam } from '../hooks/use-create-first-team';
import {
  createFirstTeamFormSchema,
  type CreateFirstTeamValues,
  FIRST_TEAM_DEFAULTS,
} from '../schema/onboarding-schema';
import { TeamSkillsField } from './team-skills-field';

const COPY = ONBOARDING_COPY;
const ROUND =
  'grid size-11 place-items-center rounded-full border border-border outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40';

const stepHours = (current: number, delta: number): number =>
  Math.min(MAX_HOURS, Math.max(MIN_HOURS, Math.round((current + delta) * 2) / 2));

function HoursPerDayField({
  control,
  disabled,
  error,
}: {
  control: Control<CreateFirstTeamValues>;
  disabled: boolean;
  error?: string;
}) {
  return (
    <>
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
        <span className="text-sm">
          {COPY.hours}
          <span className="block text-[11px] text-muted-foreground">{COPY.hoursHint}</span>
        </span>
        <Controller
          control={control}
          name="hoursPerDay"
          render={({ field }) => (
            <span className="flex items-center gap-1.5">
              <button
                type="button"
                aria-label={COPY.fewerHours}
                disabled={disabled || field.value <= MIN_HOURS}
                onClick={() => field.onChange(stepHours(field.value, -HOURS_STEP))}
                className={ROUND}
              >
                −
              </button>
              <output aria-live="polite" className="min-w-8 text-center text-lg">
                {field.value}
              </output>
              <button
                type="button"
                aria-label={COPY.moreHours}
                disabled={disabled || field.value >= MAX_HOURS}
                onClick={() => field.onChange(stepHours(field.value, HOURS_STEP))}
                className={ROUND}
              >
                +
              </button>
            </span>
          )}
        />
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-foreground">
          {error}
        </p>
      )}
    </>
  );
}

function SetupActions({
  isBusy,
  pendingDestination,
  onImportSubmit,
}: {
  isBusy: boolean;
  pendingDestination: FirstTeamDestination | null;
  onImportSubmit: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2 border-t border-border pt-3">
      <Button type="submit" disabled={isBusy} className="h-11 flex-1 rounded-pill px-5">
        {isBusy && pendingDestination === '/' ? COPY.submitting : COPY.submit}
      </Button>
      <Button
        type="button"
        variant="outline"
        disabled={isBusy}
        onClick={onImportSubmit}
        className="h-11 rounded-pill px-5"
      >
        {isBusy && pendingDestination === '/settings/import' ? COPY.submitting : COPY.submitAndImport}
      </Button>
    </div>
  );
}

/**
 * First-team setup card shown after Clerk organisation onboarding: sets the team's name, working week,
 * hours per day, time zone and optional skills, then takes the lead to Overview or Tracker import.
 */
export function FirstTeamSetupScreen() {
  const { error: submitError, isPending, submitTeam } = useCreateFirstTeam();
  const [pendingDestination, setPendingDestination] = useState<FirstTeamDestination | null>(null);
  const form = useForm<CreateFirstTeamValues>({
    resolver: zodResolver(createFirstTeamFormSchema),
    defaultValues: FIRST_TEAM_DEFAULTS,
  });

  useEffect(() => {
    const detected = canonicalTimeZone(detectTimeZone());
    if (!form.getFieldState('timezone').isDirty && detected !== DEFAULT_TIMEZONE) {
      form.setValue('timezone', detected, { shouldDirty: false });
    }
  }, [form]);

  const { errors, isSubmitting } = form.formState;
  const isBusy = isPending || isSubmitting;
  const timezoneOptions = resolveTimeZoneOptions(form.watch('timezone'));

  const submitTo = (destination: FirstTeamDestination) =>
    form.handleSubmit(async (values) => {
      setPendingDestination(destination);
      try {
        await submitTeam(values, destination);
      } finally {
        setPendingDestination(null);
      }
    });

  return (
    <div className="flex w-full max-w-xl flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h1 className="text-[26px] font-normal tracking-tight app:text-[34px]">{COPY.pageTitle}</h1>
        <p className="text-sm text-muted-foreground">{COPY.pageSubtitle}</p>
      </div>
      <PanelCard title={COPY.cardTitle} aside={COPY.cardAside}>
        <form onSubmit={(e) => void submitTo('/')(e)} noValidate className="flex flex-col gap-4">
          <Field label={COPY.teamName} hint={COPY.teamNameHint} error={errors.name?.message}>
            <input
              type="text"
              placeholder={COPY.teamNamePlaceholder}
              autoComplete="organization"
              disabled={isBusy}
              className={controlClass()}
              {...form.register('name')}
            />
          </Field>

          <div className="flex flex-col gap-1.5 border-t border-border pt-3">
            <span className="text-[11px] text-muted-foreground">{COPY.workingWeek}</span>
            <Controller
              control={form.control}
              name="workingWeekdays"
              render={({ field }) => (
                <WorkingWeekPicker
                  value={field.value}
                  onChange={field.onChange}
                  label={COPY.workingWeek}
                  days={COPY.days}
                  dayNames={COPY.dayNames}
                />
              )}
            />
            {errors.workingWeekdays?.message && (
              <p role="alert" className="text-xs font-medium text-foreground">
                {errors.workingWeekdays.message}
              </p>
            )}
          </div>

          <HoursPerDayField control={form.control} disabled={isBusy} error={errors.hoursPerDay?.message} />

          <div className="border-t border-border pt-3">
            <Field label={COPY.timezone} hint={COPY.timezoneHint} error={errors.timezone?.message}>
              <select disabled={isBusy} className={controlClass()} {...form.register('timezone')}>
                {timezoneOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <Controller
            control={form.control}
            name="skills"
            render={({ field }) => (
              <TeamSkillsField value={field.value} onChange={field.onChange} disabled={isBusy} />
            )}
          />

          {submitError && (
            <p
              role="alert"
              className="rounded-control border border-over/50 bg-over/10 px-3 py-2.5 text-xs font-medium text-foreground"
            >
              {submitError.message}
            </p>
          )}

          <SetupActions
            isBusy={isBusy}
            pendingDestination={pendingDestination}
            onImportSubmit={() => void submitTo('/settings/import')()}
          />
        </form>
      </PanelCard>
    </div>
  );
}
