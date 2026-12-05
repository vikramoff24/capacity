'use client';

import { XIcon } from 'lucide-react';
import Link from 'next/link';

import { HealthChip } from '@/components/health-chip';
import { InitialsAvatar } from '@/components/initials-avatar';
import { useReducedMotion } from '@/hooks/use-reduced-motion';
import { cn } from '@/lib/cn';
import { formatDay, formatDayRange, formatDays, formatPercent, PERCENT } from '@/lib/format';

import { TIMELINE_COPY } from '../constants/timeline-copy';
import type { TimelineDay, TimelineView } from '../types/timeline-view';
import { dayStatus, tasksOn } from '../utils/timeline-display';

type TimelineTask = TimelineView['tasks'][number];

const NONE = 0;

function taskName(task: TimelineTask): string {
  return task.externalId && task.externalId !== task.title ? `${task.externalId} ${task.title}` : task.title;
}

function TaskRow({ task, currentYear }: { task: TimelineTask; currentYear: number }) {
  const range =
    task.start && task.end ? formatDayRange({ from: task.start, to: task.end }, currentYear) : null;
  const handle = task.externalId ?? task.workItemId;
  return (
    <li className="border-t border-border text-xs">
      <Link
        href={`/work?item=${encodeURIComponent(handle)}`}
        className="flex min-h-11 items-start justify-between gap-2.5 rounded-control py-2 outline-none hover:opacity-80 focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="min-w-0">
          <span className="block text-sm leading-snug">{taskName(task)}</span>
          {range && <span className="text-muted-foreground">{range}</span>}
        </span>
        <HealthChip item={task} className="self-start" />
      </Link>
    </li>
  );
}

function Meter({ label, value, ratio }: { label: string; value: string; ratio: number }) {
  const reduced = useReducedMotion();
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-xs text-muted-foreground">
        <span>{label}</span>
        <span className="text-foreground">{value}</span>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-pill bg-muted">
        <div
          className={cn(
            'h-full w-(--fill) rounded-pill bg-brand',
            !reduced && 'transition-[width] duration-900 ease-brand',
          )}
          style={{ '--fill': `${Math.min(ratio, 1) * PERCENT}%` }}
        />
      </div>
    </div>
  );
}

/**
 * One day of the person's month: what it is and the tasks on it. The panel shows it for the picked day; on
 * phones it sits under the grid and shows today until a day is picked (canvas "Timeline — mobile").
 */
export function DayCard({
  day,
  tasks,
  currentYear,
  onClose,
}: {
  day: TimelineDay;
  tasks: TimelineTask[];
  currentYear: number;
  /** Shows the close button (only for a day the user picked). */
  onClose?: () => void;
}) {
  const onDay = tasksOn(tasks, day.date);
  return (
    <section aria-label={formatDay(day.date, currentYear)} className="rounded-control bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium">{formatDay(day.date, currentYear)}</h3>
        {onClose && (
          <button
            type="button"
            aria-label={TIMELINE_COPY.closeDay}
            onClick={onClose}
            className="grid size-11 place-items-center rounded-pill outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
          >
            <XIcon className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <p className="text-sm">{dayStatus(day)}</p>
      {onDay.length === NONE ? (
        <p className="mt-1 text-xs text-muted-foreground">{TIMELINE_COPY.noTasksOnDay}</p>
      ) : (
        <ul className="mt-1">
          {onDay.map((t) => (
            <TaskRow key={t.workItemId} task={t} currentYear={currentYear} />
          ))}
        </ul>
      )}
    </section>
  );
}

interface PersonPanelProps {
  view: TimelineView;
  pickedDay: string | null;
  onCloseDay: () => void;
}

/**
 * The selected person (canvas right-hand card; below the grid on phones): who they are, the picked day, their
 * tasks this month tagged by health, and utilisation, leave and free days for the month.
 */
export function PersonPanel({ view, pickedDay, onCloseDay }: PersonPanelProps) {
  const { person, figures, tasks } = view;
  if (!person) return null;
  const currentYear = Number(view.today.slice(0, 4));
  const day = pickedDay ? view.days.find((d) => d.date === pickedDay) : undefined;
  const roleOrSkills =
    person.role?.trim() ||
    person.skills
      .map((s) => s.trim())
      .filter(Boolean)
      .join(', ');
  const subtitle = [roleOrSkills, view.team.name.trim()].filter(Boolean).join(' · ');
  return (
    <aside
      aria-label={person.name}
      className="flex flex-col gap-4 rounded-card-mobile bg-card p-card shadow-card xl:w-72 xl:shrink-0 xl:self-start xl:rounded-card"
    >
      <div className="flex flex-col items-center gap-1 text-center max-xl:flex-row max-xl:gap-3 max-xl:text-left">
        <InitialsAvatar initials={person.initials} size="lg" />
        <div>
          <h2 className="text-lg">{person.name}</h2>
          {subtitle && <p className="text-xs text-muted-foreground">{subtitle}</p>}
        </div>
      </div>
      {day && (
        <div className="max-app:hidden">
          <DayCard day={day} tasks={tasks} currentYear={currentYear} onClose={onCloseDay} />
        </div>
      )}
      <section>
        <h3 className="mb-1 text-xs font-medium">{TIMELINE_COPY.tasksThisMonth}</h3>
        {tasks.length === NONE ? (
          <p className="border-t border-border py-2 text-xs text-muted-foreground">{TIMELINE_COPY.noTasks}</p>
        ) : (
          <ul>
            {tasks.map((t) => (
              <TaskRow key={t.workItemId} task={t} currentYear={currentYear} />
            ))}
          </ul>
        )}
      </section>
      <section className="flex flex-col gap-3">
        <h3 className="text-xs font-medium">{TIMELINE_COPY.thisMonth}</h3>
        <Meter
          label={TIMELINE_COPY.meters.utilisation}
          value={formatPercent(figures.utilisation)}
          ratio={figures.utilisation}
        />
        <Meter
          label={TIMELINE_COPY.meters.leave}
          value={`${figures.leave} / ${formatDays(figures.working)}`}
          ratio={figures.working > NONE ? figures.leave / figures.working : NONE}
        />
        <Meter
          label={TIMELINE_COPY.meters.free}
          value={formatDays(figures.free)}
          ratio={figures.working > NONE ? figures.free / figures.working : NONE}
        />
      </section>
    </aside>
  );
}
