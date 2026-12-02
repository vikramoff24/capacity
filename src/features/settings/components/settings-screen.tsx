'use client';

import Link from 'next/link';

import { PanelCard } from '@/components/panel-card';
import { QueryState } from '@/components/query-state';
import { Skeleton } from '@/components/ui/skeleton';

import { SETTINGS_COPY } from '../constants/settings-copy';
import { useSettings } from '../hooks/use-settings';
import { AppearanceCard } from './appearance-card';
import { AzureDevOpsCard } from './azure-devops-card';
import { StateMappingTable } from './state-mapping-table';
import { TeamCard } from './team-card';

const COPY = SETTINGS_COPY;
const SKELETON_CARDS = ['team', 'ado', 'states', 'appearance'];

/** The Settings loading placeholder: four cards in two columns. */
export function SettingsSkeleton() {
  return (
    <div className="grid gap-gap app:grid-cols-2">
      {SKELETON_CARDS.map((card) => (
        <Skeleton key={card} className="h-72 rounded-card bg-muted" />
      ))}
    </div>
  );
}

function ImportCard({ index }: { index: number }) {
  return (
    <PanelCard title={COPY.importCard.title} index={index}>
      <p className="text-[13px] text-muted-foreground">{COPY.importCard.body}</p>
      <Link
        href="/settings/import"
        className="inline-flex min-h-11 items-center self-start rounded-pill bg-foreground px-5 text-sm text-background outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {COPY.importCard.open}
      </Link>
    </PanelCard>
  );
}

/**
 * The Settings screen (canvas "Settings" and "Settings — mobile"): team, the Azure DevOps connection, state
 * mapping, appearance and the way into Import. Phones put the connection first.
 */
export function SettingsScreen() {
  const query = useSettings();

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-[26px] font-normal tracking-tight app:text-[34px]">{COPY.title}</h1>
      <QueryState
        query={query}
        errorMessage={COPY.loadError}
        isEmpty={() => false}
        empty={null}
        skeleton={<SettingsSkeleton />}
      >
        {(view) => (
          <div className="grid items-start gap-gap app:grid-cols-2">
            <TeamCard view={view} index={0} />
            <div className="max-app:order-first">
              <AzureDevOpsCard view={view} index={1} />
            </div>
            <StateMappingTable view={view} index={2} />
            <div className="flex flex-col gap-gap">
              <AppearanceCard view={view} index={3} />
              <ImportCard index={4} />
            </div>
          </div>
        )}
      </QueryState>
    </div>
  );
}
