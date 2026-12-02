'use client';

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

/** "Appearance" (canvas "Settings"): Light / Dark / System and the user's own Reduce motion. */
export function AppearanceCard({ view, index }: { view: SettingsView; index?: number }) {
  const { theme, setTheme } = useTheme();
  const router = useRouter();
  const setUser = useSetUserSettings();
  const current = theme ?? 'system';

  return (
    <PanelCard title={COPY.title} index={index}>
      <div role="radiogroup" aria-label={COPY.theme} className={cn('grid grid-cols-3 gap-2', LIGHT)}>
        {MODES.map((mode) => (
          <button
            key={mode.value}
            type="button"
            role="radio"
            aria-checked={current === mode.value}
            onClick={() => setTheme(mode.value)}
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
