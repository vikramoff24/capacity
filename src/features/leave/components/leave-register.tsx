'use client';

import { PanelCard } from '@/components/panel-card';
import { cn } from '@/lib/cn';
import { formatDayRange } from '@/lib/format';
import { initials } from '@/lib/team-insights';

import { LEAVE_COPY } from '../constants/leave-copy';
import type { LeaveView } from '../types/leave-view';

const COPY = LEAVE_COPY.register;

/** "Leave register" (canvas "Leave"): who, what type, when and its status (dashed pill while pending). */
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

  return (
    <PanelCard title={COPY.title} index={index} className={className}>
      {view.leaves.length === 0 ? (
        <p className="text-sm text-muted-foreground">{COPY.empty}</p>
      ) : (
        <ul>
          {view.leaves.map((leave) => (
            <li key={leave.id} className="flex items-center gap-2.5 border-t border-border py-2.5 text-sm">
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
            </li>
          ))}
        </ul>
      )}
    </PanelCard>
  );
}
