'use client';

import { useId, useState } from 'react';
import { type Control, Controller, type FieldPath, type PathValue, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { XIcon } from 'lucide-react';
import Link from 'next/link';

import { controlClass, Field } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { notify } from '@/lib/notify';

import { HOURS_STEP, MAX_HOURS, MIN_HOURS, SETTINGS_COPY } from '../constants/settings-copy';
import { useTeamSettings } from '../hooks/use-team-settings';
import {
  canonicalTimeZone,
  resolveTimeZoneOptions,
  teamSettingsFormSchema,
  type TeamSettingsFormValues,
} from '../schema/team-settings-schema';
import type { SettingsView } from '../types/settings-view';
import { WorkingWeekPicker } from './working-week-picker';

const COPY = SETTINGS_COPY.team;
const FIELD_COPY = {
  teamName: 'Team name',
  saveName: 'Save',
  saveNameAria: 'Save team name',
  timezone: 'Time zone',
} as const;
const ROUND =
  'grid size-11 place-items-center rounded-full border border-border outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40';
const ROW = 'flex items-center justify-between gap-3 border-t border-border py-3';

function SkillAdder({ onAdd }: { onAdd: (skill: string) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <button
        type="button"
        onClick={() => setDraft('')}
        className="min-h-11 rounded-pill border border-dashed border-muted-foreground px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {COPY.addSkill}
      </button>
    );
  }
  const add = () => {
    if (draft.trim()) onAdd(draft.trim());
    setDraft(null);
  };
  return (
    <span className="flex gap-1.5">
      <input
        aria-label={COPY.newSkill}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        className={cn(controlClass(), 'w-36')}
      />
      <button
        type="button"
        onClick={add}
        className="min-h-11 rounded-pill bg-foreground px-3 text-xs text-background"
      >
        {COPY.saveSkill}
      </button>
    </span>
  );
}

function HoursRow({
  control,
  onStep,
}: {
  control: Control<TeamSettingsFormValues>;
  onStep: (hours: number) => void;
}) {
  return (
    <div className={`${ROW} mt-4`}>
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
              disabled={field.value <= MIN_HOURS}
              onClick={() => onStep(field.value - HOURS_STEP)}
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
              disabled={field.value >= MAX_HOURS}
              onClick={() => onStep(field.value + HOURS_STEP)}
              className={ROUND}
            >
              +
            </button>
          </span>
        )}
      />
    </div>
  );
}

function SkillsRow({
  control,
  onUpdate,
}: {
  control: Control<TeamSettingsFormValues>;
  onUpdate: (skills: string[]) => void;
}) {
  return (
    <div className="border-t border-border py-3">
      <p className="mb-2 text-sm">{COPY.skills}</p>
      <Controller
        control={control}
        name="skills"
        render={({ field }) => (
          <div className="flex flex-wrap items-center gap-1.5">
            {field.value.map((skill) => (
              <span
                key={skill}
                className="inline-flex min-h-11 items-center gap-1 rounded-pill bg-muted pr-1 pl-3 text-xs"
              >
                {skill}
                <button
                  type="button"
                  aria-label={COPY.removeSkill(skill)}
                  onClick={() => onUpdate(field.value.filter((s) => s !== skill))}
                  className="grid size-11 place-items-center rounded-full outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon aria-hidden className="size-3.5" />
                </button>
              </span>
            ))}
            <SkillAdder
              onAdd={(skill) => {
                if (!field.value.includes(skill)) onUpdate([...field.value, skill]);
              }}
            />
          </div>
        )}
      />
    </div>
  );
}

/**
 * "Team" (canvas "Settings"): team name, working week, hours in a day, time zone, skills and the holiday
 * calendar. Every change is validated and saved at once; a new working week changes every figure in the app.
 */
export function TeamCard({ view, index }: { view: SettingsView; index?: number }) {
  const nameId = useId();
  const nameErrorId = `${nameId}-error`;
  const update = useTeamSettings();
  const normalizedZone = canonicalTimeZone(view.team.timezone);
  const form = useForm<TeamSettingsFormValues>({
    resolver: zodResolver(teamSettingsFormSchema),
    values: {
      name: view.team.name,
      timezone: normalizedZone,
      workingWeekdays: view.team.workingWeekdays,
      hoursPerDay: view.team.hoursPerDay,
      skills: view.team.skills,
    },
  });

  const save = form.handleSubmit((values) =>
    update.mutate(values, { onSuccess: () => void notify.success(COPY.saved) }),
  );
  const change = <K extends FieldPath<TeamSettingsFormValues>>(
    key: K,
    value: PathValue<TeamSettingsFormValues, K>,
  ) => {
    form.setValue(key, value, { shouldDirty: true });
    void save();
  };

  const watchedName = form.watch('name');
  const isNameDirty = watchedName.trim() !== view.team.name;
  const nameError = form.formState.errors.name?.message;
  const weekdaysError = form.formState.errors.workingWeekdays?.message;
  const timezoneOptions = resolveTimeZoneOptions(form.watch('timezone'));

  return (
    <PanelCard title={COPY.title(view.team.name)} index={index} aside={COPY.people(view.team.peopleCount)}>
      <form onSubmit={save} noValidate className="flex flex-col">
        <div className="mb-4 flex flex-col gap-1.5">
          <label htmlFor={nameId} className="text-[11px] text-muted-foreground">
            {FIELD_COPY.teamName}
          </label>
          <div className="flex gap-2">
            <input
              id={nameId}
              type="text"
              autoComplete="organization"
              aria-invalid={nameError ? true : undefined}
              aria-describedby={nameError ? nameErrorId : undefined}
              className={cn(controlClass(), 'flex-1')}
              {...form.register('name')}
            />
            <button
              type="submit"
              aria-label={FIELD_COPY.saveNameAria}
              disabled={!isNameDirty || update.isPending}
              className="min-h-11 shrink-0 rounded-pill bg-foreground px-4 text-xs font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
            >
              {FIELD_COPY.saveName}
            </button>
          </div>
          {nameError && (
            <p id={nameErrorId} role="alert" className="text-xs text-over">
              {nameError}
            </p>
          )}
        </div>

        <p className="mb-2 text-xs text-muted-foreground">{COPY.workingWeek}</p>
        <Controller
          control={form.control}
          name="workingWeekdays"
          render={({ field }) => (
            <WorkingWeekPicker value={field.value} onChange={(days) => change('workingWeekdays', days)} />
          )}
        />
        {weekdaysError && (
          <p role="alert" className="mt-2 text-xs text-over">
            {weekdaysError}
          </p>
        )}

        <HoursRow control={form.control} onStep={(hours) => change('hoursPerDay', hours)} />

        <div className="border-t border-border py-3">
          <Controller
            control={form.control}
            name="timezone"
            render={({ field }) => (
              <Field label={FIELD_COPY.timezone} error={form.formState.errors.timezone?.message}>
                <select
                  value={field.value}
                  disabled={update.isPending}
                  onChange={(e) => change('timezone', e.target.value)}
                  className={controlClass()}
                >
                  {timezoneOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </Field>
            )}
          />
        </div>

        <SkillsRow control={form.control} onUpdate={(skills) => change('skills', skills)} />

        <div className={`${ROW} pb-0`}>
          <span className="text-sm">{COPY.holidayCalendar}</span>
          <Link
            href="/leave"
            className="flex min-h-11 items-center text-[13px] text-muted-foreground hover:text-foreground"
          >
            {view.holidayCalendar?.name ?? COPY.noCalendar} ›
          </Link>
        </div>
      </form>
    </PanelCard>
  );
}
