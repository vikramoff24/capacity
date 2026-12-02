'use client';

import { useQueryClient } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { cn } from '@/lib/cn';
import { notify } from '@/lib/notify';
import { queryKeys } from '@/lib/query-keys';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useSyncNow } from '../hooks/use-sync-now';
import type { ConnectionView, SettingsView } from '../types/settings-view';
import { dateFieldsText, runResult, runTime, syncStatusText, tokenText } from '../utils/settings-display';
import { HERO_PRIMARY, HERO_SECONDARY } from './connection-message';
import { DisconnectButton } from './disconnect-button';

const COPY = SETTINGS_COPY.ado;

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-hero-muted/40 p-3">
      <dt className="text-[11px] text-hero-muted">{label}</dt>
      <dd className="mt-0.5 text-sm">{value}</dd>
    </div>
  );
}

function RecentSyncs({ connection, timezone }: { connection: ConnectionView; timezone: string }) {
  return (
    <div>
      <h3 className="mb-1 text-[11px] font-normal text-hero-muted">{COPY.recent}</h3>
      {connection.recentRuns.length === 0 ? (
        <p className="text-xs text-hero-muted">{COPY.noRuns}</p>
      ) : (
        <ul>
          {connection.recentRuns.map((run) => (
            <li
              key={run.id}
              className="flex justify-between gap-2 border-t border-hero-muted/25 py-1.5 text-xs"
            >
              <span>{runTime(run, timezone)}</span>
              <span className="text-right text-hero-muted">{runResult(run)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

interface ConnectionDetailsProps {
  view: SettingsView;
  connection: ConnectionView;
  onReplace: () => void;
}

/**
 * The connected card's body (canvas "Settings"): what is synced, **Sync now**, **Replace token**, when it last
 * synced and the last 5 runs. A failed Sync now (an expired token) refreshes the card, which then shows "stopped".
 */
export function ConnectionDetails({ view, connection, onReplace }: ConnectionDetailsProps) {
  const sync = useSyncNow();
  const queryClient = useQueryClient();
  const teamId = useTeamId();
  const syncNow = () =>
    sync.mutate(undefined, {
      onSuccess: (result) =>
        void notify.success(
          result.status === 'running' ? COPY.syncRunning : COPY.syncResult(result.created + result.updated),
        ),
      onError: () => void queryClient.invalidateQueries({ queryKey: queryKeys.settings(teamId) }),
    });
  const stopped = connection.status === 'stopped';

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-2">
        <Tile label={COPY.tiles.plansWith} value={COPY.tiles.tasksOnly} />
        <Tile label={COPY.tiles.writesBack} value={COPY.tiles.readOnly} />
        <Tile label={COPY.tiles.dateFields} value={dateFieldsText(connection)} />
        <Tile label={COPY.tiles.token} value={tokenText(connection, view.today)} />
        <Tile
          label={COPY.tiles.sprint}
          value={connection.useIterationDates ? COPY.tiles.sprintOn : COPY.tiles.sprintOff}
        />
      </dl>
      <div className="flex gap-2">
        {!stopped && (
          <button type="button" onClick={syncNow} disabled={sync.isPending} className={HERO_PRIMARY}>
            {sync.isPending ? COPY.syncing : COPY.syncNow}
          </button>
        )}
        <button type="button" onClick={onReplace} className={HERO_SECONDARY}>
          {COPY.replaceToken}
        </button>
      </div>
      <p aria-live="polite" className="flex items-center gap-1.5 text-xs">
        <span
          aria-hidden
          className={cn(
            'size-2 rounded-full',
            sync.isPending ? 'bg-brand' : stopped ? 'bg-over' : 'bg-success',
          )}
        />
        {sync.isPending ? COPY.syncing : syncStatusText(connection, Date.now())}
      </p>
      <RecentSyncs connection={connection} timezone={view.team.timezone} />
      <DisconnectButton teamId={view.team.id} />
    </div>
  );
}
