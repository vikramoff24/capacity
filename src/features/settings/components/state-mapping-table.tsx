'use client';

import { type FormEvent, useId, useRef, useState } from 'react';

import { controlClass } from '@/components/labelled-field';
import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { STATE_CATEGORIES, type StateCategory } from '@/lib/domain';
import { notify } from '@/lib/notify';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useAddStateMapping, useSetStateMapping } from '../hooks/use-settings-mutations';
import type { SettingsView } from '../types/settings-view';

const COPY = SETTINGS_COPY.states;

const isCategory = (value: string): value is StateCategory => STATE_CATEGORIES.some((c) => c === value);
const stateSlug = (rawState: string): string =>
  rawState
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'state';

function CategoryOptions() {
  return (
    <>
      {STATE_CATEGORIES.map((c) => (
        <option key={c} value={c}>
          {COPY.categories[c]}
        </option>
      ))}
    </>
  );
}

interface StateAdderProps {
  existingStates: ReadonlySet<string>;
}

function StateAdder({ existingStates }: StateAdderProps) {
  const addMapping = useAddStateMapping();
  const baseId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [rawState, setRawState] = useState('');
  const [category, setCategory] = useState<StateCategory>('in_progress');
  const [validationError, setValidationError] = useState<string | null>(null);

  const resetAndFocusTrigger = () => {
    setOpen(false);
    setRawState('');
    setCategory('in_progress');
    setValidationError(null);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = rawState.trim();
    if (!trimmed) {
      setValidationError(COPY.emptyError);
      return;
    }
    if (existingStates.has(trimmed.toLowerCase())) {
      setValidationError(COPY.duplicateError);
      return;
    }
    setValidationError(null);
    addMapping.mutate(
      { rawState: trimmed, category },
      {
        onSuccess: () => {
          void notify.success(COPY.added);
          resetAndFocusTrigger();
        },
      },
    );
  };

  if (!open) {
    return (
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-11 self-start rounded-pill border border-dashed border-muted-foreground px-3.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {COPY.addState}
      </button>
    );
  }

  const inputId = `${baseId}-raw-state`;
  const categoryId = `${baseId}-category`;
  const errorText = validationError ?? addMapping.error?.message ?? null;

  return (
    <form
      aria-label={COPY.addFormLabel}
      noValidate
      onSubmit={handleSubmit}
      className="flex flex-col gap-2 pt-1"
    >
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor={inputId} className="sr-only">
          {COPY.stateName}
        </label>
        <input
          id={inputId}
          name="rawState"
          type="text"
          value={rawState}
          placeholder={COPY.statePlaceholder}
          onChange={(e) => {
            setRawState(e.target.value);
            if (validationError) setValidationError(null);
          }}
          aria-invalid={errorText ? true : undefined}
          className={cn(controlClass(), 'min-w-40 flex-1')}
        />
        <label htmlFor={categoryId} className="sr-only">
          {COPY.groupLabel}
        </label>
        <select
          id={categoryId}
          name="category"
          value={category}
          disabled={addMapping.isPending}
          onChange={(e) => {
            const next = e.target.value;
            if (isCategory(next)) setCategory(next);
          }}
          className={cn(controlClass(), 'w-36 flex-none rounded-pill')}
        >
          <CategoryOptions />
        </select>
      </div>
      {errorText && (
        <p role="alert" className="text-xs text-over">
          {errorText}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="submit"
          disabled={addMapping.isPending}
          className="min-h-11 rounded-pill bg-foreground px-4 text-xs font-medium text-background outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {addMapping.isPending ? COPY.adding : COPY.addSubmit}
        </button>
        <button
          type="button"
          onClick={resetAndFocusTrigger}
          className="min-h-11 rounded-pill border border-border px-3.5 text-xs outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COPY.cancelAdd}
        </button>
      </div>
    </form>
  );
}

/** "State mapping" (canvas "Settings"): each Azure DevOps state and the group it counts as. */
export function StateMappingTable({ view, index }: { view: SettingsView; index?: number }) {
  const setMapping = useSetStateMapping();
  const baseId = useId();
  const existingStates = new Set(view.stateMappings.map((m) => m.rawState.trim().toLowerCase()));

  return (
    <PanelCard title={COPY.title} index={index}>
      <p className="text-xs text-muted-foreground">{COPY.intro}</p>
      <ul>
        {view.stateMappings.map((m, rowIdx) => {
          const selectId = `${baseId}-state-${stateSlug(m.rawState)}-${rowIdx}`;
          const selectName = `stateMapping-${stateSlug(m.rawState)}-${rowIdx}`;
          return (
            <li
              key={m.rawState}
              className="flex items-center justify-between gap-3 border-t border-border py-2.5 text-sm"
            >
              <span>{m.rawState}</span>
              <select
                id={selectId}
                name={selectName}
                aria-label={COPY.category(m.rawState)}
                value={m.category}
                disabled={setMapping.isPending}
                onChange={(e) => {
                  const category = e.target.value;
                  if (isCategory(category)) {
                    setMapping.mutate(
                      { rawState: m.rawState, category },
                      { onSuccess: () => void notify.success(COPY.saved) },
                    );
                  }
                }}
                className={cn(controlClass(), 'w-36 flex-none rounded-pill')}
              >
                <CategoryOptions />
              </select>
            </li>
          );
        })}
      </ul>
      <StateAdder existingStates={existingStates} />
    </PanelCard>
  );
}
