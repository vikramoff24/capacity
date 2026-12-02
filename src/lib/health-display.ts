import type { Health, RiskReason } from '@/engine/health';

/**
 * How a work item's health reads on screen (canvas "Work items" and "Timeline"). An at-risk item whose
 * assignee is over 100% in its window shows as "Overloaded" (status.md, Task 6 note); the rest map 1:1.
 */
export const HEALTH_TONES = ['overdue', 'at_risk', 'overloaded', 'on_track', 'no_dates'] as const;
export type HealthTone = (typeof HEALTH_TONES)[number];

export const HEALTH_LABEL: Record<HealthTone, string> = {
  overdue: 'Overdue',
  at_risk: 'At risk',
  overloaded: 'Overloaded',
  on_track: 'On track',
  no_dates: 'No dates',
};

export interface HealthLike {
  health: Health;
  reasons: readonly RiskReason[];
}

export function healthTone({ health, reasons }: HealthLike): HealthTone {
  if (health === 'at_risk' && reasons.includes('overloaded_in_window')) return 'overloaded';
  return health;
}

/** One plain sentence per at-risk reason, in the engine's order. */
export const REASON_TEXT: Record<RiskReason, string> = {
  not_started_near_end: 'Not started and due within two working days.',
  leave_in_window: 'An assignee is on leave before it is due.',
  overloaded_in_window: 'An assignee is over 100% on some of its days.',
  effort_exceeds_capacity: 'The work left is more than the free days before it is due.',
  no_available_days: 'No one assigned has a working day left before it is due.',
};

const HEALTH_TEXT: Record<Health, string> = {
  overdue: 'Its end date has passed but it is still open. Close it or move the dates.',
  at_risk: '',
  on_track: 'On track: the work fits the free days before it is due.',
  no_dates: 'Give it dates and an assignee to plan it.',
};

/** Why the item has its health, in words (the panel's explanation line). */
export function healthExplanation({ health, reasons }: HealthLike): string {
  if (health !== 'at_risk') return HEALTH_TEXT[health];
  return reasons.map((r) => REASON_TEXT[r]).join(' ');
}
