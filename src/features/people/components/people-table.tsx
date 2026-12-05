'use client';

import Link from 'next/link';

import { InitialsAvatar } from '@/components/initials-avatar';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';

import { PEOPLE_COPY } from '../constants/people-copy';
import type { PersonRow } from '../types/people-view';
import { currentTaskText } from '../utils/people-display';
import { StatusPill } from './status-pill';
import { WeekLoad } from './week-load';

/** Row entry stagger (motion spec #10: rows settle in turn). */
const ROW_STAGGER_MS = 30;
const COLUMNS = PEOPLE_COPY.columns;

export const timelineHref = (slug: string) => `/timeline?person=${encodeURIComponent(slug)}`;

/** The name cell: avatar and the name, linking to the person's Timeline. */
function NameLink({ row }: { row: PersonRow }) {
  return (
    <Link
      href={timelineHref(row.slug)}
      className={cn(
        'inline-flex min-h-11 items-center gap-2.5 rounded-control outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
        !row.isActive && 'text-muted-foreground',
      )}
    >
      <InitialsAvatar initials={row.initials} tone="quiet" />
      <span>{row.name}</span>
    </Link>
  );
}

interface PeopleListProps {
  rows: PersonRow[];
  onEdit: (person: PersonRow, trigger?: HTMLElement | null) => void;
}

/** Desktop: the canvas table (Name, Skills, This week, Current task, Azure DevOps, Status, Edit). */
export function PeopleTable({ rows, onEdit }: PeopleListProps) {
  const reduced = useReducedMotion();
  return (
    <div className="w-full min-w-0 overflow-x-auto rounded-card bg-card px-3.5 pt-2.5 pb-3.5 shadow-card max-app:hidden">
      <table className="w-full min-w-180 border-separate border-spacing-y-1 text-sm">
        <caption className="sr-only">{PEOPLE_COPY.tableLabel}</caption>
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="px-2.5 py-2 font-normal">
              {COLUMNS.name}
            </th>
            <th scope="col" className="font-normal">
              {COLUMNS.skills}
            </th>
            <th scope="col" className="font-normal">
              {COLUMNS.thisWeek}
            </th>
            <th scope="col" className="font-normal">
              {COLUMNS.currentTask}
            </th>
            <th scope="col" className="font-normal">
              {COLUMNS.azureDevOps}
            </th>
            <th scope="col" className="font-normal">
              {COLUMNS.status}
            </th>
            <th scope="col" className="font-normal">
              <span className="sr-only">{COLUMNS.actions}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const taskText = currentTaskText(row);
            return (
              <tr
                key={row.id}
                className={cn('hover:bg-muted', !reduced && 'animate-card-in motion-reduce:animate-none')}
                style={{ '--delay': `${i * ROW_STAGGER_MS}ms` }}
              >
                <td className="rounded-l-control px-2.5">
                  <NameLink row={row} />
                </td>
                <td>{row.skills.join(', ') || '—'}</td>
                <td>
                  {row.isActive ? <WeekLoad ratio={row.thisWeek} /> : <span className="text-muted-foreground">—</span>}
                </td>
                <td className="max-w-52 truncate" title={taskText}>
                  {taskText}
                </td>
                <td className="max-w-44 truncate" title={row.adoIdentity ?? undefined}>
                  {row.adoIdentity ?? PEOPLE_COPY.notLinked}
                </td>
                <td>
                  <StatusPill status={row.status} />
                </td>
                <td className="rounded-r-control pr-2 text-right">
                  <button
                    type="button"
                    aria-label={PEOPLE_COPY.editAria(row.name)}
                    onClick={(e) => onEdit(row, e.currentTarget)}
                    className="inline-flex min-h-11 items-center rounded-pill px-3 text-xs text-muted-foreground outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {PEOPLE_COPY.editPerson}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Phones: one card per person (canvas "People — mobile"): name, status, current task and this week's load. */
export function PeopleCards({ rows, onEdit }: PeopleListProps) {
  return (
    <ul aria-label={PEOPLE_COPY.tableLabel} className="flex flex-col gap-2 app:hidden">
      {rows.map((row) => (
        <li key={row.id} className="flex items-start gap-3 rounded-card-mobile bg-card p-3.5 shadow-card">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <NameLink row={row} />
              <div className="flex items-center gap-1">
                <StatusPill status={row.status} />
                <button
                  type="button"
                  aria-label={PEOPLE_COPY.editAria(row.name)}
                  onClick={(e) => onEdit(row, e.currentTarget)}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-pill px-3 text-xs text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {PEOPLE_COPY.editPerson}
                </button>
              </div>
            </div>
            <p className="truncate text-xs text-muted-foreground">{currentTaskText(row)}</p>
            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
              {row.isActive ? <WeekLoad ratio={row.thisWeek} className="text-xs" /> : <span>—</span>}
              {row.adoIdentity && <span className="truncate">{row.adoIdentity}</span>}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
