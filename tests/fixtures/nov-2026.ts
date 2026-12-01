/**
 * The six-developer team from the canvas (design/canvas/timeline.dc.html, work-items.dc.html,
 * leave.dc.html), November 2026, today Tue 10 Nov. No effort is set on any item, so every
 * allocation is a flat 100% and the fixture reproduces the canvas numbers: 120 working days,
 * 16 leave days, 104 available, 63 days of load (61%), 2 overloaded days (Aditiya 12–13 Nov).
 * Effort-based tests set `remainingDays` on a copy.
 *
 * Canvas readings (guesses noted where the canvas is not explicit):
 * - Canvas day offsets below 1 are October: -12 → 19 Oct, -4 → 27 Oct (work-items `fmt`).
 * - All leave is "Approved" in leave.dc.html, so none is pending; none is a half day.
 * - Work-item titles are the full ones from work-items.dc.html; 28143 has no title on the canvas
 *   beyond its id, so its title is "28143".
 * - Backlog items 100803 (Vishok), 97407 (unassigned) and the manual "Referral" have no dates.
 *   Guess: their state is `not_started` (the canvas shows "—"); the manual item gets id `manual-referral`.
 * - Allocations carry no dates or pinned %, so they follow the item's dates at 100%.
 */
import type {
  Allocation,
  EngineInput,
  Leave,
  Person,
  StateCategory,
  TeamCalendar,
  WorkItem,
} from '@/engine/types';

const FULL_CAPACITY_PCT = 100;
const HOURS_PER_DAY = 8;

const calendar: TeamCalendar = {
  workingWeekdays: [1, 2, 3, 4, 5],
  holidays: [
    { date: '2026-11-01', name: 'Karnataka Rajyotsava', half: false }, // a Sunday
    { date: '2026-11-09', name: 'Deepavali', half: false }, // a Monday
  ],
  hoursPerDay: HOURS_PER_DAY,
};

const person = (id: string, name: string): Person => ({
  id,
  name,
  capacityPct: FULL_CAPACITY_PCT,
  active: true,
});

const people: Person[] = [
  person('vaibhav', 'Vaibhav'),
  person('shrey', 'Shrey'),
  person('vishok', 'Vishok'),
  person('aditiya', 'Aditiya'),
  person('yasir', 'Yasir'),
  person('sanskar', 'Sanskar'),
];

const approved = (l: Pick<Leave, 'id' | 'personId' | 'from' | 'to' | 'type'>): Leave => ({
  ...l,
  halfFirst: false,
  halfLast: false,
  status: 'approved',
});

const leaves: Leave[] = [
  approved({ id: 'l-shrey-annual', personId: 'shrey', from: '2026-11-10', to: '2026-11-20', type: 'Annual' }),
  approved({
    id: 'l-vishok-annual',
    personId: 'vishok',
    from: '2026-11-10',
    to: '2026-11-11',
    type: 'Annual',
  }),
  approved({
    id: 'l-sanskar-annual',
    personId: 'sanskar',
    from: '2026-11-26',
    to: '2026-11-30',
    type: 'Annual',
  }),
  approved({ id: 'l-vaibhav-sick', personId: 'vaibhav', from: '2026-11-02', to: '2026-11-02', type: 'Sick' }),
  approved({ id: 'l-sanskar-sick', personId: 'sanskar', from: '2026-11-10', to: '2026-11-10', type: 'Sick' }),
];

interface ItemRow {
  id: string;
  title: string;
  start: string | null;
  end: string | null;
  state: StateCategory;
  /** `null` for an unassigned item (no allocation). */
  personId: string | null;
}

const rows: ItemRow[] = [
  // Scheduled (work-items.dc.html "Scheduled" tab).
  {
    id: '80021',
    title: 'PA linked PHARMA Automation – Claims',
    start: '2026-10-27',
    end: '2026-11-04',
    state: 'in_progress',
    personId: 'vaibhav',
  },
  {
    id: '93338',
    title: 'QNDC Codes enhancement',
    start: '2026-11-06',
    end: '2026-11-06',
    state: 'in_progress',
    personId: 'vaibhav',
  },
  {
    id: '65988',
    title: 'Override of denial codes – remarks',
    start: '2026-11-01',
    end: '2026-11-05',
    state: 'in_progress',
    personId: 'sanskar',
  },
  {
    id: '28143',
    title: '28143',
    start: '2026-10-19',
    end: '2026-11-11',
    state: 'in_progress',
    personId: 'shrey',
  },
  {
    id: '87628',
    title: 'Record trust timestamp on OTP validation',
    start: '2026-11-04',
    end: '2026-11-24',
    state: 'in_progress',
    personId: 'vishok',
  },
  {
    id: '97810',
    title: 'Capture and log login source IPs',
    start: '2026-11-05',
    end: '2026-11-18',
    state: 'in_progress',
    personId: 'aditiya',
  },
  {
    id: '98324',
    title: 'New travel certificate in MVHI receipt',
    start: '2026-11-12',
    end: '2026-11-13',
    state: 'not_started',
    personId: 'aditiya',
  },
  {
    id: '82174',
    title: 'Associated provider for individual members',
    start: '2026-11-09',
    end: '2026-11-30',
    state: 'in_progress',
    personId: 'vaibhav',
  },
  {
    id: '25982',
    title: 'MOPH – Claims IDS field mapping',
    start: '2026-11-01',
    end: '2026-11-13',
    state: 'in_progress',
    personId: 'yasir',
  },
  {
    id: '83869',
    title: 'Agent code / licence no issue',
    start: '2026-11-16',
    end: '2026-11-16',
    state: 'not_started',
    personId: 'yasir',
  },
  {
    id: '101010',
    title: 'Age restriction for family limit (child)',
    start: '2026-11-17',
    end: '2026-11-19',
    state: 'not_started',
    personId: 'yasir',
  },
  // Backlog (no dates).
  {
    id: '100803',
    title: 'Enhancements for provider policy guidelines',
    start: null,
    end: null,
    state: 'not_started',
    personId: 'vishok',
  },
  {
    id: '97407',
    title: 'FR2 & FR3 – appeal remarks categorisation',
    start: null,
    end: null,
    state: 'not_started',
    personId: null,
  },
  { id: 'manual-referral', title: 'Referral', start: null, end: null, state: 'not_started', personId: null },
];

const workItems: WorkItem[] = rows.map((r) => ({
  id: r.id,
  title: r.title,
  start: r.start,
  end: r.end,
  stateCategory: r.state,
  remainingDays: null,
  estimateDays: null,
}));

const allocations: Allocation[] = rows.flatMap((r) =>
  r.personId === null
    ? []
    : [{ id: `a-${r.id}`, personId: r.personId, workItemId: r.id, pinnedPct: null, start: null, end: null }],
);

export const nov2026: EngineInput = {
  today: '2026-11-10',
  calendar,
  people,
  leaves,
  workItems,
  allocations,
};
