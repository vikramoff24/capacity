'use client';

import { useState } from 'react';

import { cva } from 'class-variance-authority';

import { PanelCard } from '@/components/panel-card';
import { isMockMode } from '@/mocks/mode';

import { SETTINGS_COPY } from '../constants/settings-copy';
import type { ConnectionView, SettingsView } from '../types/settings-view';
import { agoText, daysUntil, shortDate } from '../utils/settings-display';
import { ConnectionDetails } from './connection-details';
import { ConnectionForm } from './connection-form';
import { ReplaceTokenForm } from './replace-token-form';

const COPY = SETTINGS_COPY.ado;

type CardStatus = ConnectionView['status'] | 'none';

const pillVariants = cva('flex-none rounded-pill px-2.5 py-1 text-[11px]', {
  variants: {
    status: {
      connected: 'bg-success/25 text-hero-foreground',
      expiring: 'bg-brand text-brand-foreground',
      stopped: 'bg-over text-brand-foreground',
      none: 'border border-hero-muted text-hero-foreground',
    },
  },
});

const BANNER = 'animate-pop-in rounded-2xl px-3.5 py-3 text-[13px] leading-normal text-brand-foreground';
const BANNER_BUTTON =
  'mt-2 block h-11 rounded-pill bg-brand-foreground px-4 text-xs font-medium text-hero-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-brand';

/** The expiring (yellow) or stopped (orange) banner, each with Replace token. */
function Banner({
  view,
  connection,
  onReplace,
}: {
  view: SettingsView;
  connection: ConnectionView;
  onReplace: () => void;
}) {
  if (connection.status === 'connected') return null;
  const expiring = connection.status === 'expiring';
  const text = expiring
    ? COPY.expiring(
        daysUntil(view.today, connection.tokenExpiresOn),
        shortDate(connection.tokenExpiresOn, view.today),
      )
    : COPY.stopped(connection.lastSuccessAt && agoText(connection.lastSuccessAt, Date.now()));
  return (
    <div role={expiring ? 'status' : 'alert'} className={`${BANNER} ${expiring ? 'bg-brand' : 'bg-over'}`}>
      {text}
      <button type="button" onClick={onReplace} className={BANNER_BUTTON}>
        {COPY.replaceToken}
      </button>
    </div>
  );
}

/**
 * The Azure DevOps connection card (canvas "Settings", the hero card): not connected → the setup form;
 * connected / expiring / stopped → status, banner, details, Sync now and the last 5 runs; Replace token
 * swaps the details for the token form. The token itself is never shown, only "•••• {last4}".
 */
export function AzureDevOpsCard({ view, index }: { view: SettingsView; index?: number }) {
  const [replacing, setReplacing] = useState(false);
  const { connection } = view;
  const status: CardStatus = connection?.status ?? 'none';

  return (
    <PanelCard
      title={COPY.title}
      tone="hero"
      index={index}
      action={<span className={pillVariants({ status })}>{COPY.status[status]}</span>}
    >
      {isMockMode() && <p className="-mt-2 text-xs text-hero-muted">{COPY.mockMode}</p>}
      {connection && (
        <p className="-mt-2 text-xs break-all text-hero-muted">
          {`${connection.organizationUrl.replace(/^https:\/\//, '')} / ${connection.project} / ${connection.areaPath}`}
        </p>
      )}
      {connection === null ? (
        <>
          <p className="text-[13px] text-hero-muted">{SETTINGS_COPY.connectionForm.intro}</p>
          <ConnectionForm teamId={view.team.id} />
        </>
      ) : replacing ? (
        <ReplaceTokenForm teamId={view.team.id} connection={connection} onDone={() => setReplacing(false)} />
      ) : (
        <>
          <Banner view={view} connection={connection} onReplace={() => setReplacing(true)} />
          <ConnectionDetails view={view} connection={connection} onReplace={() => setReplacing(true)} />
        </>
      )}
      <div className="mt-1 flex items-center justify-between border-t border-hero-muted/30 pt-3 text-[13px]">
        <span>{COPY.jira}</span>
        <span className="rounded-pill border border-dashed border-hero-muted px-2.5 py-0.75 text-[11px] text-hero-muted">
          {COPY.comingLater}
        </span>
      </div>
    </PanelCard>
  );
}
