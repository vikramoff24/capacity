'use client';

import { cn } from '@/lib/cn';

import { SETTINGS_COPY } from '../constants/settings-copy';

/** The result of Test connection or of a save, on the hero card: green when it worked, orange when not. */
export function ConnectionMessage({ ok, children }: { ok: boolean; children: string }) {
  return (
    <p
      role={ok ? 'status' : 'alert'}
      className={cn(
        'animate-pop-in rounded-[14px] px-3 py-2.5 text-xs leading-normal text-hero-foreground',
        ok ? 'bg-success/20' : 'bg-over/25',
      )}
    >
      {children}
    </p>
  );
}

interface MutationState {
  isPending: boolean;
  error: Error | null;
}

interface TestAndSaveProps {
  test: MutationState & { data?: { displayName: string; taskCount: number } };
  save: MutationState;
  /** True when the last passing test was run with the values now in the form. */
  isTested: boolean;
  saveLabel: string;
  onTest: () => void;
}

const COPY = SETTINGS_COPY.connectionForm;

/**
 * The test result, any error, **Test connection** and the save button (enabled only after a passing test of
 * the same values). Shared by the setup form and Replace token.
 */
export function TestAndSave({ test, save, isTested, saveLabel, onTest }: TestAndSaveProps) {
  return (
    <>
      {isTested && test.data && (
        <ConnectionMessage ok>{COPY.tested(test.data.displayName, test.data.taskCount)}</ConnectionMessage>
      )}
      {test.error && <ConnectionMessage ok={false}>{test.error.message}</ConnectionMessage>}
      {save.error && <ConnectionMessage ok={false}>{save.error.message}</ConnectionMessage>}
      <div className="flex gap-2">
        <button type="button" onClick={onTest} disabled={test.isPending} className={HERO_SECONDARY}>
          {test.isPending ? COPY.testing : COPY.test}
        </button>
        <button type="submit" disabled={!isTested || save.isPending} className={HERO_PRIMARY}>
          {save.isPending ? COPY.saving : saveLabel}
        </button>
      </div>
    </>
  );
}

/** Button classes on the hero card: the yellow primary and the outlined secondary (both ≥ 44px). */
export const HERO_PRIMARY =
  'h-11 flex-1 rounded-pill bg-brand text-[13px] font-medium text-brand-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:bg-hero-muted/30 disabled:text-hero-muted';
export const HERO_SECONDARY =
  'h-11 flex-1 rounded-pill border border-hero-muted/50 text-[13px] text-hero-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60';
