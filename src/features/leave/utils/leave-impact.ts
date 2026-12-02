import { leaveOn, roundDays } from '@/engine/availability';
import { eachDay, workingDayValue } from '@/engine/calendar';
import { itemHealth } from '@/engine/health';
import { allocationWindow, COUNTED_STATES } from '@/engine/load';
import type { EngineInput, Leave } from '@/engine/types';
import { overlaps } from '@/lib/date-ranges';
import { type TeamData, workItemMeta } from '@/lib/team-data';

import type { LeaveImpact } from '../types/leave-view';

const NONE = 0;

/** Working days a leave record takes: per day the smaller of the working-day value and the leave value. */
export function leaveWorkingDays(input: EngineInput, leave: Leave): number {
  const total = eachDay(leave.from, leave.to).reduce((sum, d) => {
    const value = leaveOn([leave], { personId: leave.personId, d, statuses: [leave.status] });
    return sum + Math.min(workingDayValue(input.calendar, d), value);
  }, NONE);
  return roundDays(total);
}

/**
 * What a new leave record would do (canvas "Add leave" impact line): its working days, and the person's open
 * tasks whose window overlaps it, with their health once the leave is counted (pending leave counts as
 * tentative, so it can raise at-risk without lowering availability).
 */
export function leaveImpact(data: TeamData, leave: Leave): LeaveImpact {
  const input: EngineInput = { ...data.input, leaves: [...data.input.leaves, leave] };
  const items = new Map(input.workItems.map((w) => [w.id, w]));
  const affected = input.allocations.flatMap((a) => {
    const item = items.get(a.workItemId);
    if (a.personId !== leave.personId || !item || !COUNTED_STATES.includes(item.stateCategory)) return [];
    const window = allocationWindow(a, item);
    if (!window || !overlaps({ from: window.start, to: window.end }, leave)) return [];
    const meta = workItemMeta(data, item.id);
    return [
      {
        itemId: item.id,
        label: meta.externalId ?? item.title,
        end: window.end,
        health: itemHealth(input, item.id).health,
      },
    ];
  });
  return {
    workingDays: leaveWorkingDays(input, leave),
    affected: affected.sort((a, b) => a.end.localeCompare(b.end) || a.label.localeCompare(b.label)),
  };
}
