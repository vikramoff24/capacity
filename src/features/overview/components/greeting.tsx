'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';

import { QueryState } from '@/components/query-state';
import { Skeleton } from '@/components/ui/skeleton';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { formatDay, formatPercent, formatWeekday } from '@/lib/format';

import { OVERVIEW_COPY, TYPE_MS_PER_CHAR } from '../constants/overview-copy';
import { useOverview } from '../hooks/use-overview';
import type { OverviewView } from '../types/overview-view';
import { greetingPart } from '../utils/overview-display';

const noSubscription = () => () => {};
const localHour = () => new Date().getHours();
/** The server does not know the viewer's hour: it renders the neutral greeting. */
const serverHour = () => null;

/** Types `text` in letter by letter with a blinking caret (motion spec #1). Remount it to restart. */
function TypedText({ text }: { text: string }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setShown((n) => {
        if (n >= text.length) clearInterval(timer);
        return Math.min(n + 1, text.length);
      });
    }, TYPE_MS_PER_CHAR);
    return () => clearInterval(timer);
  }, [text]);

  return (
    <span aria-hidden="true">
      {text.slice(0, shown)}
      <span className="ml-0.5 inline-block h-7 w-0.5 animate-caret bg-foreground align-middle" />
    </span>
  );
}

/** "Tue 10 Nov · 3 working, 3 on leave", or "Sat 5 Dec · Weekend · 2 in team" on non-working days. */
function daySummary({ today, todayIsWorkingDay, todayHoliday, kpis }: OverviewView): string {
  const day = `${formatWeekday(today)} ${formatDay(today, Number(today.slice(0, 4)))}`;
  if (!todayIsWorkingDay) {
    const status = todayHoliday
      ? OVERVIEW_COPY.summaryHoliday(todayHoliday, kpis.teamSize)
      : OVERVIEW_COPY.summaryWeekend(kpis.teamSize);
    return `${day} · ${status}`;
  }
  return `${day} · ${OVERVIEW_COPY.summary(kpis.teamSize - kpis.onLeaveToday, kpis.onLeaveToday)}`;
}

/** Assigned / Leave / Free capacity as shares of the month's working days (canvas, under the greeting). */
function MonthShares({ view }: { view: OverviewView }) {
  const { working, load, leave, free } = view.teamLoad.figures;
  const share = (n: number) => formatPercent(working > 0 ? n / working : 0);
  const shares = [
    { id: 'assigned', label: OVERVIEW_COPY.share.assigned, value: share(load) },
    { id: 'leave', label: OVERVIEW_COPY.share.leave, value: share(leave) },
    { id: 'free', label: OVERVIEW_COPY.share.free, value: share(free) },
  ];
  return (
    <dl className="hidden gap-6 text-xs text-muted-foreground app:flex">
      {shares.map((s) => (
        <div key={s.id} className="flex flex-col gap-1">
          <dt>{s.label}</dt>
          <dd className="text-sm font-medium text-foreground">{s.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * "Good morning, Vikram" by the viewer's time of day, typed in, with the day and the month's shares. The
 * heading shows in every state; on an error the screen shows the one error card, so this part shows nothing.
 */
export function Greeting({ name }: { name: string | null }) {
  const reduced = useReducedMotion();
  const hour = useSyncExternalStore(noSubscription, localHour, serverHour);
  const query = useOverview();
  const salutation = OVERVIEW_COPY.greeting[greetingPart(hour)];
  const text = name ? `${salutation}, ${name}` : salutation;

  return (
    <div className="flex flex-col gap-2">
      <h1 className="text-3xl font-normal tracking-tight app:text-display">
        {reduced ? text : <TypedText key={text} text={text} />}
        {!reduced && <span className="sr-only">{text}</span>}
      </h1>
      {query.status !== 'error' && (
        <QueryState
          query={query}
          errorMessage={OVERVIEW_COPY.loadError}
          isEmpty={() => false}
          empty={null}
          skeleton={<Skeleton className="h-5 w-56 rounded-pill bg-muted" />}
        >
          {(view) => (
            <>
              <p className="text-sm text-muted-foreground">{daySummary(view)}</p>
              <MonthShares view={view} />
            </>
          )}
        </QueryState>
      )}
    </div>
  );
}
