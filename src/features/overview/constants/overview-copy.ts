/** Every string the Overview shows (docs/engineering-standards.md § 6: copy lives with the feature). */
export const OVERVIEW_COPY = {
  loadError: 'Couldn’t load the overview.',
  emptyTeam: 'No one is on this team yet. Add people to see their capacity.',
  addPeople: 'Add people',
  greeting: {
    morning: 'Good morning',
    afternoon: 'Good afternoon',
    evening: 'Good evening',
    /** Before the browser knows the local hour (server render). */
    neutral: 'Hello',
  },
  summary: (working: number, onLeave: number) => `${working} working, ${onLeave} on leave`,
  summaryWeekend: (teamSize: number) => `Weekend · ${teamSize} in team`,
  summaryHoliday: (holiday: string, teamSize: number) => `${holiday} · ${teamSize} in team`,
  share: { assigned: 'Assigned', leave: 'Leave', free: 'Free capacity' },
  kpi: {
    teamSize: 'Team size',
    onLeaveToday: 'On leave today',
    overloaded: 'Overloaded this week',
    needAttention: 'Need attention',
    utilised: 'Utilised',
  },
  kpiLabel: 'Key figures',
  free: {
    title: 'Free next 2 weeks',
    unit: 'person-days',
    empty: 'No one has free days in the next 2 weeks.',
    days: (n: string) => `${n}d`,
  },
  load: {
    title: 'Team load',
    openTimeline: 'Open timeline',
    average: 'avg. utilisation',
    empty: 'No one to show yet.',
    overTip: (pct: string, range: string) => `${pct} on ${range}`,
  },
  capacity: {
    title: 'Capacity this week',
    titleForRange: (range: string) => `Capacity · ${range}`,
    working: 'working',
    leave: 'leave',
    free: 'free',
    days: (load: string, available: string) => `${load} / ${available} days`,
    status: { over: 'Over', tight: 'Tight', fine: 'On track' },
    aria: (load: string, available: string) => `${load} of ${available} available days assigned this week`,
    ariaForRange: (load: string, available: string, range: string) =>
      `${load} of ${available} available days assigned for ${range}`,
  },
  attention: {
    title: 'Needs attention',
    empty: 'Nothing needs attention. Every item is on track.',
    resolved: (done: number, total: number) => `${done}/${total} resolved`,
    resolve: (title: string) => `Mark resolved: ${title}`,
    reopen: (title: string) => `Reopen: ${title}`,
    seeAll: (n: number) => `See all ${n}`,
    tag: { overdue: 'Overdue', at_risk: 'At risk', overloaded: 'Over' },
    ended: (day: string) => `ended ${day}`,
    due: (day: string) => `due ${day}`,
    noDates: 'no dates',
    overloadedTitle: (range: string) => `Overloaded ${range}`,
    unassigned: 'Unassigned',
    reasons: {
      not_started_near_end: 'not started',
      leave_in_window: 'on leave',
      overloaded_in_window: 'overloaded',
      effort_exceeds_capacity: 'more effort than time',
      no_available_days: 'no days left',
    },
  },
  away: {
    title: 'Away this week',
    empty: 'Everyone is in this week.',
    leaveGroup: (type: string) => `${type} leave`,
    holidays: 'Holidays',
    pending: 'pending',
  },
  week: {
    holiday: 'Holiday',
    onLeave: (names: string) => `${names} on leave`,
    pending: 'Pending',
    empty: 'Nothing planned this week.',
    noSpecialEvents: 'No leave, holidays, or overloads this week.',
    days: 'Days',
    listLabel: 'This week',
    previousWeek: (day: string) => `${day} (previous week)`,
    nextWeek: (day: string) => `${day} (next week)`,
  },
} as const;

/** Card entry stagger (motion spec #1: cards fade up, staggered 80 ms). */
export const CARD_STAGGER_MS = 80;

/** Week strip chips pop in 100 ms apart (motion spec #6). */
export const WEEK_CHIP_STAGGER_MS = 100;

/** The greeting types in at 45 ms a letter (motion spec #1). */
export const TYPE_MS_PER_CHAR = 45;

/** Utilisation from which "Capacity this week" reads "Tight". */
export const TIGHT_UTILISATION = 0.85;

/** How many "Needs attention" entries the phone layout shows before "See all". */
export const MOBILE_ATTENTION_LIMIT = 3;

/** The Overview's links into other screens. */
export const OVERVIEW_LINKS = { timeline: '/timeline', work: '/work', people: '/people' } as const;
