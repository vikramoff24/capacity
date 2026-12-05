/** Every string the Leave screen shows (docs/engineering-standards.md § 6: copy lives with the feature). */
export const LEAVE_COPY = {
  title: 'Leave & holidays',
  phoneTitle: 'Leave',
  loadError: 'Couldn’t load leave.',
  subtitle: (month: string, leaveDays: string, holidays: number) => {
    const leaveUnit = leaveDays === '1' ? 'leave day' : 'leave days';
    const holidayUnit = holidays === 1 ? 'holiday' : 'holidays';
    return `${month} · ${leaveDays} ${leaveUnit} across the team · ${holidays} ${holidayUnit}`;
  },
  monthNav: { previous: 'Previous month', next: 'Next month' },
  strip: {
    title: 'Who’s away',
    caption: 'Leave by person and day',
    scrollLabel: 'Who’s away by day (scrolls sideways)',
    person: 'Person',
    holiday: 'holiday',
    weekend: 'not a working day',
    legend: { annual: 'Annual', sick: 'Sick', pending: 'Pending', holiday: 'Holiday' },
    empty: 'No one on this team yet.',
    goToPeople: 'Go to People',
  },
  register: {
    title: 'Leave register',
    empty: 'No leave this month.',
    halfDay: 'half day',
    status: { approved: 'Approved', pending: 'Pending', rejected: 'Rejected' },
    approve: 'Approve',
    reject: 'Reject',
    approveAria: (name: string) => `Approve ${name}’s leave`,
    rejectAria: (name: string) => `Reject ${name}’s leave`,
    editAria: (name: string) => `Edit ${name}’s leave`,
    deleteAria: (name: string) => `Delete ${name}’s leave`,
    approved: 'Leave approved',
    rejected: 'Leave rejected',
    updated: 'Leave updated',
    deleted: 'Leave deleted',
    saveEdit: 'Save changes',
    savingEdit: 'Saving…',
    cancel: 'Cancel',
  },
  holidays: {
    title: 'Holidays',
    empty: 'No holidays this month.',
    add: '+ Add holiday',
    name: 'Holiday name',
    date: 'Date',
    half: 'Half day',
    save: 'Save holiday',
    cancel: 'Cancel',
    saved: 'Holiday saved · working days updated',
    updated: 'Holiday updated · working days updated',
    deleted: 'Holiday deleted · working days updated',
    editAria: (name: string) => `Edit ${name}`,
    deleteAria: (name: string) => `Delete ${name}`,
  },
  form: {
    title: 'Add leave',
    description: 'Record leave dates and check which tasks are affected.',
    open: '+ Add leave',
    emptyTeam: 'Add a team member in People before recording leave.',
    goToPeople: 'Go to People',
    person: 'Person',
    type: 'Type',
    from: 'From',
    to: 'To',
    halfLast: 'Half day on the last day',
    status: 'Status',
    save: 'Save leave',
    saving: 'Saving…',
    saved: 'Leave saved · capacity and at-risk tasks updated',
    statuses: { approved: 'Approved', pending: 'Pending' },
    impactLoading: 'Checking what this affects…',
    impactError: 'Couldn’t check what this affects.',
    impact: (name: string, days: string, affects: string) => `${name} · ${days}. Affects: ${affects}`,
    noTasks: 'no tasks in that window.',
    affectsItem: (label: string, end: string, risk: string) => `${label} (ends ${end})${risk}`,
    atRisk: ' — at risk',
    overdue: ' — overdue',
    tentative: ' Shown as tentative until approved.',
  },
} as const;

/** Leave types offered by the Add leave form (canvas "Add leave"). */
export const LEAVE_TYPES = ['Annual', 'Sick', 'Casual', 'Comp off'] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

/** Day cells in the strip pop in 15 ms apart (motion spec #11). */
export const STRIP_STAGGER_MS = 15;
