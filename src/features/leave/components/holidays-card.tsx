'use client';

import { useState } from 'react';

import { PencilIcon, Trash2Icon } from 'lucide-react';

import { PanelCard } from '@/components/panel-card';
import { formatDay, formatWeekday } from '@/lib/format';
import { notify } from '@/lib/notify';

import { LEAVE_COPY } from '../constants/leave-copy';
import { useDeleteHoliday } from '../hooks/use-leave-mutations';
import type { LeaveView } from '../types/leave-view';
import { HolidayForm } from './holiday-form';

const COPY = LEAVE_COPY.holidays;
const ACTION_ICON =
  'grid size-11 shrink-0 place-items-center rounded-pill text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

/** "Holidays" (canvas "Leave"): the month's holidays, Add/Edit/Delete controls (changes working days everywhere). */
export function HolidaysCard({
  view,
  index,
  className,
}: {
  view: LeaveView;
  index?: number;
  className?: string;
}) {
  const [adding, setAdding] = useState(false);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const remove = useDeleteHoliday();
  const year = Number(view.month.slice(0, 4));
  const firstDay = view.days[0]?.date ?? view.today;

  const onDelete = (date: string) =>
    remove.mutate(
      { date },
      {
        onSuccess: () => {
          void notify.success(COPY.deleted);
          if (editingDate === date) setEditingDate(null);
        },
      },
    );

  return (
    <PanelCard title={COPY.title} index={index} className={className}>
      {view.holidays.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.empty}</p>
      ) : (
        <ul>
          {view.holidays.map((h) => (
            <li key={h.date} className="border-t border-border py-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-32 flex-1">
                  <span>{h.name}</span>
                  <div className="text-xs text-muted-foreground">
                    {formatWeekday(h.date)} {formatDay(h.date, year)}
                    {h.half ? ` · ${COPY.half}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={COPY.editAria(h.name)}
                    title="Edit"
                    disabled={remove.isPending}
                    onClick={() => {
                      setAdding(false);
                      setEditingDate((cur) => (cur === h.date ? null : h.date));
                    }}
                    className={ACTION_ICON}
                  >
                    <PencilIcon className="size-4" aria-hidden />
                  </button>
                  <button
                    type="button"
                    aria-label={COPY.deleteAria(h.name)}
                    title="Delete"
                    disabled={remove.isPending}
                    onClick={() => onDelete(h.date)}
                    className={ACTION_ICON}
                  >
                    <Trash2Icon className="size-4" aria-hidden />
                  </button>
                </div>
              </div>
              {editingDate === h.date && (
                <HolidayForm initial={h} defaultDate={h.date} onDone={() => setEditingDate(null)} />
              )}
            </li>
          ))}
        </ul>
      )}
      {adding ? (
        <HolidayForm
          defaultDate={view.month === view.today.slice(0, 7) ? view.today : firstDay}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button
          type="button"
          onClick={() => {
            setEditingDate(null);
            setAdding(true);
          }}
          className="min-h-11 w-full rounded-control border border-dashed border-muted-foreground text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {COPY.add}
        </button>
      )}
    </PanelCard>
  );
}
