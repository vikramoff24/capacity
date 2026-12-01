/** A calendar day as `YYYY-MM-DD` in the team's timezone. The engine never sees timestamps. */
export type ISODate = string;

export type StateCategory = 'not_started' | 'in_progress' | 'done' | 'removed';

export interface TeamCalendar {
  /** 0 = Sunday … 6 = Saturday. */
  workingWeekdays: number[];
  holidays: { date: ISODate; name: string; half: boolean }[];
  hoursPerDay: number;
}

export interface Person {
  id: string;
  name: string;
  capacityPct: number;
  active: boolean;
}

export interface Leave {
  id: string;
  personId: string;
  from: ISODate;
  to: ISODate;
  halfFirst: boolean;
  halfLast: boolean;
  type: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface WorkItem {
  id: string;
  title: string;
  start: ISODate | null;
  end: ISODate | null;
  stateCategory: StateCategory;
  remainingDays: number | null;
  estimateDays: number | null;
}

export interface Allocation {
  id: string;
  personId: string;
  workItemId: string;
  pinnedPct: number | null;
  start: ISODate | null;
  end: ISODate | null;
}

export interface EngineInput {
  today: ISODate;
  calendar: TeamCalendar;
  people: Person[];
  leaves: Leave[];
  workItems: WorkItem[];
  allocations: Allocation[];
}
