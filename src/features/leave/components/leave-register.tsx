'use client';

import { useState } from 'react';

import { PencilIcon, Trash2Icon } from 'lucide-react';

import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { formatDayRange } from '@/lib/format';
import { notify } from '@/lib/notify';
import { initials } from '@/lib/team-insights';

import { LEAVE_COPY } from '../constants/leave-copy';
import { useDeleteLeave, useUpdateLeaveStatus } from '../hooks/use-leave-mutations';
import type { LeaveView } from '../types/leave-view';
import { EditLeaveForm } from './edit-leave-form';

const COPY = LEAVE_COPY.register;
const ACTION_ICON =
  'grid size-11 shrink-0 place-items-center rounded-pill text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';
const STATUS_ACTION =
  'inline-flex min-h-11 items-center rounded-pill border border-border px-3 text-xs outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50';

/** "Leave register" (canvas "Leave"): who, what type, when, its status, and Approve/Reject/Edit/Delete controls. */
export function LeaveRegister({
  view,
  index,
  className,
}: {
  view: LeaveView;
  index?: number;
  className?: string;
}) {
  const year = Number(view.month.slice(0, 4));
  const [editingId, setEditingId] = useState<string | null>(null);
  const updateStatus = useUpdateLeaveStatus();
  const remove = useDeleteLeave();
  const busy = updateStatus.isPending || remove.isPending;

  const setStatus = (id: string, status: 'approved' | 'rejected') =>
    updateStatus.mutate(
      { id, status },
      { onSuccess: () => void notify.success(status === 'approved' ? COPY.approved : COPY.rejected) },
    );

  const onDelete = (id: string) =>
    remove.mutate(
      { id },
      {
        onSuccess: () => {
          void notify.success(COPY.deleted);
          if (editingId === id) setEditingId(null);
        },
      },
    );

  return (
    <PanelCard title={COPY.title} index={index} className={className}>
      {view.leaves.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.empty}</p>
      ) : (
        <ul>
          {view.leaves.map((leave) => (
            <li key={leave.id} className="border-t border-border py-2.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex min-w-40 flex-1 items-center gap-2">
                  <span
                    aria-hidden
                    className="grid size-7 flex-none place-items-center rounded-full bg-muted text-[10px] font-semibold max-app:hidden"
                  >
                    {initials(leave.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    {leave.name}
                    <span className="text-[11px] text-muted-foreground">
                      {' · '}
                      {leave.type}
                      {(leave.halfFirst || leave.halfLast) && ` · ${COPY.halfDay}`}
                    </span>
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs whitespace-nowrap text-muted-foreground">
                    {formatDayRange(leave, year)}
                  </span>
                  <span
                    className={cn(
                      'rounded-pill px-2.5 py-0.75 text-[11px]',
                      leave.status === 'pending' ? 'border border-dashed border-muted-foreground' : 'bg-muted',
                    )}
                  >
                    {COPY.status[leave.status]}
                  </span>
                  <div className="flex items-center gap-1">
                    {leave.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          aria-label={COPY.approveAria(leave.name)}
                          disabled={busy}
                          onClick={() => setStatus(leave.id, 'approved')}
                          className={STATUS_ACTION}
                        >
                          {COPY.approve}
                        </button>
                        <button
                          type="button"
                          aria-label={COPY.rejectAria(leave.name)}
                          disabled={busy}
                          onClick={() => setStatus(leave.id, 'rejected')}
                          className={STATUS_ACTION}
                        >
                          {COPY.reject}
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      aria-label={COPY.editAria(leave.name)}
                      title="Edit"
                      disabled={busy}
                      onClick={() => setEditingId((cur) => (cur === leave.id ? null : leave.id))}
                      className={ACTION_ICON}
                    >
                      <PencilIcon className="size-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      aria-label={COPY.deleteAria(leave.name)}
                      title="Delete"
                      disabled={busy}
                      onClick={() => onDelete(leave.id)}
                      className={ACTION_ICON}
                    >
                      <Trash2Icon className="size-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
              {editingId === leave.id && <EditLeaveForm leave={leave} onDone={() => setEditingId(null)} />}
            </li>
          ))}
        </ul>
      )}
    </PanelCard>
  );
}
