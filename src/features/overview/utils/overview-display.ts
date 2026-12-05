import { formatDay, formatDayRange, formatPercent, formatWeekday } from '@/lib/format';

import { OVERVIEW_COPY, OVERVIEW_LINKS, TIGHT_UTILISATION } from '../constants/overview-copy';
import type { AttentionEntry, OverviewView } from '../types/overview-view';

const COPY = OVERVIEW_COPY;
const NOON = 12;
const EVENING = 17;
const INITIALS_LENGTH = 2;

export type GreetingPart = keyof typeof OVERVIEW_COPY.greeting;

/** Which greeting fits the local hour; `null` (hour not known yet) gives the neutral one. */
export function greetingPart(hour: number | null): GreetingPart {
  if (hour === null) return 'neutral';
  if (hour < NOON) return 'morning';
  return hour < EVENING ? 'afternoon' : 'evening';
}

/** Two capital letters for an avatar: first letters of two words, else the first two letters. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const [first, second] = words;
  if (!first) return '–';
  const letters = second ? `${first.charAt(0)}${second.charAt(0)}` : first.slice(0, INITIALS_LENGTH);
  return letters.toUpperCase();
}

const yearOf = (view: OverviewView): number => Number(view.today.slice(0, 4));

/** "Overloaded 12–13 Nov": the first to last overloaded day. */
const daysRange = (days: string[], year: number): string =>
  formatDayRange({ from: days[0] ?? '', to: days.at(-1) ?? '' }, year);

export interface AttentionRow {
  id: string;
  kind: AttentionEntry['kind'];
  href: string | null;
  initials: string;
  title: string;
  tag: string;
  detail: string;
}

const workItemHref = (e: { workItemId: string; externalId: string | null }): string =>
  `${OVERVIEW_LINKS.work}?item=${encodeURIComponent(e.externalId ?? e.workItemId)}`;

const overloadedHref = (entry: Extract<AttentionEntry, { kind: 'overloaded' }>): string => {
  const firstDay = entry.days[0];
  const params = new URLSearchParams({ person: entry.personId });
  if (firstDay) {
    params.set('month', firstDay.slice(0, 7));
    params.set('day', firstDay);
  }
  return `${OVERVIEW_LINKS.timeline}?${params.toString()}`;
};

const itemTitle = (e: { externalId: string | null; title: string }): string =>
  e.externalId && e.externalId !== e.title ? `${e.externalId} ${e.title}` : e.title;

const who = (assignees: string[]): string =>
  assignees.length > 0 ? assignees.join(', ') : COPY.attention.unassigned;

function attentionRow(entry: AttentionEntry, year: number): AttentionRow {
  const tag = COPY.attention.tag[entry.kind];
  switch (entry.kind) {
    case 'overdue':
      return {
        id: `overdue-${entry.workItemId}`,
        kind: entry.kind,
        href: workItemHref(entry),
        initials: initials(entry.assignees[0] ?? ''),
        title: itemTitle(entry),
        tag,
        detail: `${who(entry.assignees)} · ${COPY.attention.ended(formatDay(entry.end, year))}`,
      };
    case 'at_risk': {
      const when = entry.end ? COPY.attention.due(formatDay(entry.end, year)) : COPY.attention.noDates;
      const why = entry.reasons.map((r) => COPY.attention.reasons[r]);
      return {
        id: `at_risk-${entry.workItemId}`,
        kind: entry.kind,
        href: workItemHref(entry),
        initials: initials(entry.assignees[0] ?? ''),
        title: itemTitle(entry),
        tag,
        detail: `${who(entry.assignees)} · ${[when, ...why].join(', ')}`,
      };
    }
    case 'overloaded':
      return {
        id: `overloaded-${entry.personId}`,
        kind: entry.kind,
        href: overloadedHref(entry),
        initials: initials(entry.name),
        title: COPY.attention.overloadedTitle(daysRange(entry.days, year)),
        tag,
        detail: `${entry.name} · ${formatPercent(entry.peak)}`,
      };
  }
}

/** The Needs attention list, worded like the canvas ("Vaibhav · ended 4 Nov"). */
export const attentionRows = (view: OverviewView): AttentionRow[] =>
  view.needsAttention.map((entry) => attentionRow(entry, yearOf(view)));

/** The word under the "Capacity this week" ring. */
export function capacityStatus(utilisation: number): string {
  if (utilisation > 1) return COPY.capacity.status.over;
  return utilisation >= TIGHT_UTILISATION ? COPY.capacity.status.tight : COPY.capacity.status.fine;
}

/** Team load bars: month utilisation per person; an overloaded person is highlighted with their peak. */
export function loadBars(view: OverviewView) {
  const year = yearOf(view);
  const overloaded = new Map(
    view.needsAttention.flatMap((e) => (e.kind === 'overloaded' ? [[e.personId, e] as const] : [])),
  );
  return view.teamLoad.people.map((p) => {
    const over = overloaded.get(p.personId);
    return {
      id: p.personId,
      label: initials(p.name),
      name: p.name,
      value: p.utilisation,
      highlight: over !== undefined,
      tip: over
        ? COPY.load.overTip(formatPercent(over.peak), daysRange(over.days, year))
        : `${p.name} · ${formatPercent(p.utilisation)}`,
    };
  });
}

export interface AwayGroup {
  id: string;
  heading: string;
  rows: { id: string; name: string; dates: string }[];
}

/** "Away this week": one group per leave type (in order of first leave), then the week's holidays. */
export function awayGroups(view: OverviewView): AwayGroup[] {
  const year = yearOf(view);
  const groups = new Map<string, AwayGroup>();
  for (const leave of view.awayThisWeek) {
    const group = groups.get(leave.type) ?? {
      id: leave.type,
      heading: COPY.away.leaveGroup(leave.type),
      rows: [],
    };
    const dates = formatDayRange(leave, year);
    group.rows.push({
      id: leave.leaveId,
      name: leave.name,
      dates: leave.status === 'pending' ? `${dates} · ${COPY.away.pending}` : dates,
    });
    groups.set(leave.type, group);
  }
  const holidays = view.week.flatMap((d) =>
    d.holiday
      ? [{ id: d.date, name: d.holiday, dates: `${formatWeekday(d.date)} ${formatDay(d.date, year)}` }]
      : [],
  );
  const result = [...groups.values()];
  return holidays.length > 0
    ? [...result, { id: 'holidays', heading: COPY.away.holidays, rows: holidays }]
    : result;
}

export interface WeekColumn {
  date: string;
  weekday: string;
  day: number;
  isToday: boolean;
}

/** The week strip's columns: the working days, plus any holiday that falls on a weekday. */
export const weekColumns = (view: OverviewView): WeekColumn[] =>
  view.week
    .filter((d) => d.isWorkingDay || d.holiday !== null)
    .map((d) => ({
      date: d.date,
      weekday: formatWeekday(d.date),
      day: Number(d.date.slice(8)),
      isToday: d.isToday,
    }));

export type WeekEventTone = 'holiday' | 'leave' | 'pending' | 'over';

export interface WeekEvent {
  id: string;
  tone: WeekEventTone;
  title: string;
  detail: string;
  /** 1-based grid column and how many columns it spans. */
  start: number;
  span: number;
}

/** The first and last visible column inside [from, to], or null when none is. */
function columnsWithin(columns: WeekColumn[], range: { from: string; to: string }) {
  const inside = columns.flatMap((c, i) => (c.date >= range.from && c.date <= range.to ? [i + 1] : []));
  const first = inside[0];
  const last = inside.at(-1);
  return first === undefined || last === undefined ? null : { start: first, span: last - first + 1 };
}

/** Chips on the week strip: holidays, leave and overloads, left to right. */
export function weekEvents(view: OverviewView): WeekEvent[] {
  const year = yearOf(view);
  const columns = weekColumns(view);
  const holidays = view.week.flatMap((d) => {
    const place = d.holiday ? columnsWithin(columns, { from: d.date, to: d.date }) : null;
    return d.holiday && place
      ? [
          {
            id: `holiday-${d.date}`,
            tone: 'holiday' as const,
            title: d.holiday,
            detail: COPY.week.holiday,
            ...place,
          },
        ]
      : [];
  });
  const leave = view.awayThisWeek.flatMap((l) => {
    const place = columnsWithin(columns, l);
    if (!place) return [];
    const tone: WeekEventTone = l.status === 'pending' ? 'pending' : 'leave';
    const detail =
      l.status === 'pending' ? `${formatDayRange(l, year)} · ${COPY.week.pending}` : formatDayRange(l, year);
    return [{ id: l.leaveId, tone, title: `${l.name} · ${COPY.away.leaveGroup(l.type)}`, detail, ...place }];
  });
  const over = view.needsAttention.flatMap((e) => {
    if (e.kind !== 'overloaded') return [];
    const place = columnsWithin(columns, { from: e.days[0] ?? '', to: e.days.at(-1) ?? '' });
    if (!place) return [];
    const title = `${e.name} · ${formatPercent(e.peak)}`;
    return [
      { id: `over-${e.personId}`, tone: 'over' as const, title, detail: daysRange(e.days, year), ...place },
    ];
  });
  return [...holidays, ...leave, ...over].sort((a, b) => a.start - b.start);
}
