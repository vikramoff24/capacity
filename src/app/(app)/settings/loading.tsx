import { SettingsSkeleton } from '@/features/settings';

const LOADING_LABEL = 'Loading…';

/** Shown while Settings is prefetched on the server. */
export default function SettingsLoading() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">{LOADING_LABEL}</span>
      <SettingsSkeleton />
    </div>
  );
}
