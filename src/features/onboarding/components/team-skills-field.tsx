'use client';

import { useState } from 'react';

import { XIcon } from 'lucide-react';

import { controlClass } from '@/components/labelled-field';
import { cn } from '@/lib/cn';

import { ONBOARDING_COPY } from '../constants/onboarding-copy';

const COPY = ONBOARDING_COPY;

interface TeamSkillsFieldProps {
  value: readonly string[];
  onChange: (skills: string[]) => void;
  disabled?: boolean;
}

/** Optional list of team skill pills with keyboard-friendly input and 44px touch targets. */
export function TeamSkillsField({ value, onChange, disabled = false }: TeamSkillsFieldProps) {
  const [draft, setDraft] = useState('');

  const addSkill = () => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    if (!value.includes(trimmed)) onChange([...value, trimmed]);
    setDraft('');
  };

  return (
    <div className="flex flex-col gap-2 border-t border-border pt-3">
      <span className="text-[11px] text-muted-foreground">{COPY.skills}</span>
      {value.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {value.map((skill) => (
            <span
              key={skill}
              className="inline-flex min-h-11 items-center gap-1 rounded-pill bg-muted pr-1 pl-3 text-xs"
            >
              {skill}
              <button
                type="button"
                disabled={disabled}
                aria-label={COPY.removeSkill(skill)}
                onClick={() => onChange(value.filter((item) => item !== skill))}
                className="grid size-11 place-items-center rounded-full outline-none hover:bg-background focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40"
              >
                <XIcon aria-hidden className="size-3.5" />
              </button>
            </span>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <input
          type="text"
          aria-label={COPY.newSkill}
          placeholder={COPY.skillsPlaceholder}
          disabled={disabled}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addSkill();
            }
          }}
          className={cn(controlClass(), 'flex-1')}
        />
        <button
          type="button"
          disabled={disabled || !draft.trim()}
          onClick={addSkill}
          className="min-h-11 rounded-pill border border-border px-4 text-xs font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50"
        >
          {COPY.saveSkill}
        </button>
      </div>
    </div>
  );
}
