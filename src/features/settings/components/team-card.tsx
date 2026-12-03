'use client';

import { useState } from 'react';
import { Controller, type FieldPath, type PathValue, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { XIcon } from 'lucide-react';
import Link from 'next/link';

import { controlClass } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { notify } from '@/lib/notify';

import { HOURS_STEP, MAX_HOURS, MIN_HOURS, SETTINGS_COPY } from '../constants/settings-copy';
import { useUpdateTeamSettings } from '../hooks/use-settings-mutations';
import { teamSettingsFormSchema, type TeamSettingsFormValues } from '../schema/team-settings-form-schema';
import type { SettingsView } from '../types/settings-view';
import { WorkingWeekPicker } from './working-week-picker';

const COPY = SETTINGS_COPY.team;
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

/**
 * "Team" (canvas "Settings"): working week, hours in a day, skills and the holiday calendar. Every change is
 * validated and saved at once; a new working week changes every figure in the app.
 */
export function TeamCard({ view, index }: { view: SettingsView; index?: number }) {
  const update = useUpdateTeamSettings();
  const form = useForm<TeamSettingsFormValues>({
    resolver: zodResolver(teamSettingsFormSchema),
    values: {
      workingWeekdays: view.team.workingWeekdays,
      hoursPerDay: view.team.hoursPerDay,
      skills: view.team.skills,
    },
  });
  const save = form.handleSubmit((values) =>
    update.mutate(
      { ...values, timezone: view.team.timezone },
      { onSuccess: () => void notify.success(COPY.saved) },
    ),
  );
  const change = <K extends FieldPath<TeamSettingsFormValues>>(
    key: K,
    value: PathValue<TeamSettingsFormValues, K>,
  ) => {
    form.setValue(key, value, { shouldDirty: true });
    void save();
  };
  const error = form.formState.errors.workingWeekdays?.message;

  return (
    <PanelCard title={COPY.title(view.team.name)} index={index} aside={COPY.people(view.team.peopleCount)}>
      <form onSubmit={save} noValidate className="flex flex-col">
        <p className="mb-2 text-xs text-muted-foreground">{COPY.workingWeek}</p>
        <Controller
          control={form.control}
          name="workingWeekdays"
          render={({ field }) => (
            <WorkingWeekPicker value={field.value} onChange={(days) => change('workingWeekdays', days)} />
          )}
        />
        {error && (
          <p role="alert" className="mt-2 text-xs text-over">
            {error}
          </p>
        )}
        <div className={`${ROW} mt-4`}>
          <span className="text-sm">
            {COPY.hours}
            <span className="block text-[11px] text-muted-foreground">{COPY.hoursHint}</span>
          </span>
          <Controller
            control={form.control}
            name="hoursPerDay"
            render={({ field }) => (
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={COPY.fewerHours}
                  disabled={field.value <= MIN_HOURS}
                  onClick={() => change('hoursPerDay', field.value - HOURS_STEP)}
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
                  onClick={() => change('hoursPerDay', field.value + HOURS_STEP)}
                  className={ROUND}
                >
                  +
                </button>
              </span>
            )}
          />
        </div>
        <div className="border-t border-border py-3">
          <p className="mb-2 text-sm">{COPY.skills}</p>
          <Controller
            control={form.control}
            name="skills"
            render={({ field }) => (
              <div className="flex flex-wrap items-center gap-1.5">
                {field.value.map((skill) => (
                  <span
                    key={skill}
                    className="flex items-center gap-1 rounded-pill bg-muted py-1 pr-1 pl-3 text-xs"
                  >
                    {skill}
                    <button
                      type="button"
                      aria-label={COPY.removeSkill(skill)}
                      onClick={() =>
                        change(
                          'skills',
                          field.value.filter((s) => s !== skill),
                        )
                      }
                      className="grid size-7 place-items-center rounded-full outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <XIcon aria-hidden className="size-3" />
                    </button>
                  </span>
                ))}
                <SkillAdder
                  onAdd={(skill) => {
                    if (!field.value.includes(skill)) change('skills', [...field.value, skill]);
                  }}
                />
              </div>
            )}
          />
        </div>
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
