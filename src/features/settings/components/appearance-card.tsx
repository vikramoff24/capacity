'use client';

import { type KeyboardEvent, useRef, useSyncExternalStore } from 'react';

import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';

import { PanelCard } from '@/components/panel-card';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/cn';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useSetUserSettings } from '../hooks/use-settings-mutations';
import type { SettingsView } from '../types/settings-view';

const COPY = SETTINGS_COPY.appearance;
/* Swatches from tokens: the light page colour is `background` in light mode and `hero` in dark mode (and back). */
const LIGHT =
  '[--light:var(--background)] [--dark:var(--hero)] dark:[--light:var(--hero)] dark:[--dark:var(--background)]';
const MODES = [
  { value: 'light', label: COPY.modes.light, swatch: 'bg-(--light)' },
  { value: 'dark', label: COPY.modes.dark, swatch: 'bg-(--dark)' },
  {
    value: 'system',
    label: COPY.modes.system,
    swatch: 'bg-[linear-gradient(90deg,var(--light)_50%,var(--dark)_50%)]',
  },
] as const;

const emptySubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

/** "Appearance" (canvas "Settings"): Light / Dark / System and the user's own Reduce motion. */
export function AppearanceCard({ view, index }: { view: SettingsView; index?: number }) {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, getClientMounted, getServerMounted);
  const radioRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const router = useRouter();
  const setUser = useSetUserSettings();
  // `theme` is undefined during SSR; wait for client mount before marking any radio checked to avoid a
  // hydration mismatch that can leave `System` stuck checked after reloading Dark/Light.
  const current = mounted ? (theme ?? 'system') : null;

  const moveFocus = (indexNow: number, delta: number) => {
    const nextIndex = (indexNow + delta + MODES.length) % MODES.length;
    const nextMode = MODES[nextIndex];
    if (!nextMode) return;
    setTheme(nextMode.value);
    radioRefs.current[nextIndex]?.focus();
  };

  const handleRadioKeyDown = (indexNow: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      event.preventDefault();
      moveFocus(indexNow, 1);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      event.preventDefault();
      moveFocus(indexNow, -1);
    }
  };

  return (
    <PanelCard title={COPY.title} index={index}>
      <div role="radiogroup" aria-label={COPY.theme} className={cn('grid grid-cols-3 gap-2', LIGHT)}>
        {MODES.map((mode, i) => (
          <button
            key={mode.value}
            ref={(el) => {
              radioRefs.current[i] = el;
            }}
            type="button"
            role="radio"
            aria-checked={current === mode.value}
            onClick={() => setTheme(mode.value)}
            onKeyDown={(e) => handleRadioKeyDown(i, e)}
            className={cn(
              'flex h-21 flex-col items-center justify-center gap-2 rounded-[18px] bg-background text-[13px] outline-none focus-visible:ring-2 focus-visible:ring-ring',
              current === mode.value ? 'border-2 border-brand' : 'border border-border',
            )}
          >
            <span aria-hidden className={cn('h-5.5 w-8.5 rounded-lg border border-border', mode.swatch)} />
            {mode.label}
          </button>
        ))}
      </div>
      <label className="mt-1 flex min-h-11 items-center justify-between gap-3 border-t border-border pt-3.5">
        <span className="text-sm">
          {COPY.reduceMotion}
          <span className="block text-[11px] text-muted-foreground">{COPY.reduceMotionHint}</span>
        </span>
        <Switch
          checked={view.user.reduceMotion}
          disabled={setUser.isPending}
          onCheckedChange={(reduceMotion) =>
            setUser.mutate({ reduceMotion }, { onSuccess: () => router.refresh() })
          }
        />
      </label>
    </PanelCard>
  );
}
