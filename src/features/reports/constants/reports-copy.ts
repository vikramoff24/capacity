const dayNoun = (count: string) => (count === '1' ? 'day' : 'days');

/** Every string the Reports screen shows (docs/engineering-standards.md § 6: copy lives with the feature). */
export const REPORTS_COPY = {
  title: 'Reports',
  loadError: 'Couldn’t load the report.',
  empty: 'No one is on this team yet. Add people to see a report.',
  periodLabel: 'Period',
  short: { week: 'Week', custom: 'Range' },
  periods: { week: 'This week', month: 'This month', custom: 'Custom' },
  subtitle: {
    week: (range: string) => `This week · ${range} · live`,
    month: (month: string, range: string) => `${month} · ${range} · past days from nightly snapshots`,
    custom: (range: string) => `${range} · past days from nightly snapshots`,
  },
  custom: { from: 'From', to: 'To', apply: 'Show' },
  exports: {
    label: 'Export',
    xlsx: 'Excel',
    csv: 'CSV',
    pdf: 'PDF',
    download: (format: string) => `Download the report as ${format}`,
  },
  tiles: {
    label: 'Report figures',
    capacity: 'Capacity',
    capacitySub: (people: number) => `${people} ${people === 1 ? 'person' : 'people'} · working days`,
    leave: 'Leave',
    leaveSub: (pct: string) => `${pct} of capacity`,
    assigned: 'Assigned',
    assignedSub: (available: string) => `of ${available} available days`,
    utilisation: 'Utilisation',
    utilisationSub: 'team average',
    overload: 'Overload days',
    overloadNone: 'no one overbooked',
  },
  bars: {
    title: 'By person',
    legend: { assigned: 'Assigned', leave: 'Leave', free: 'Free', over: 'Over 100%' },
    note: 'Bars are the person’s working days in the period. Utilisation = assigned ÷ available (leave excluded).',
    aria: (p: { name: string; assigned: string; leave: string; free: string; pct: string }) =>
      `${p.name}: ${p.assigned} assigned, ${p.leave} leave, ${p.free} free, ${p.pct} utilised`,
  },
  summary: {
    title: 'Summary for your manager',
    copy: 'Copy',
    copied: 'Summary copied',
    copyFailed: 'Couldn’t copy. Select the text and copy it instead.',
    team: (t: { period: string; people: number; working: string; leave: string; pct: string }) =>
      `${t.period}: ${t.people} ${t.people === 1 ? 'developer' : 'developers'}, ${t.working} working ${dayNoun(t.working)}, ${t.leave} ${dayNoun(t.leave)} of leave (${t.pct}).`,
    utilisation: (pct: string) => `Utilisation ${pct} of available time.`,
    risks: (parts: string) => `Risks: ${parts}.`,
    noRisks: 'Risks: none right now.',
    overdue: (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'} past their end date`,
    atRiskFromLeave: (n: number) => `${n} at risk from leave`,
    atRisk: (n: number) => `${n} at risk`,
    overbooked: (name: string, days: string) => `${name} overbooked on ${days}`,
    spare: (people: string) => `Spare capacity: ${people}.`,
    and: ' and ',
  },
  trend: {
    title: 'Trend',
    note: 'The app saves a snapshot every night, so past months never change. The trend fills in as months close.',
  },
} as const;
