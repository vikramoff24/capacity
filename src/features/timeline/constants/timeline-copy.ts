/** Words on the Timeline screen (canvas "Timeline" and "Timeline — mobile"). */
export const TIMELINE_COPY = {
  title: 'Timeline',
  team: 'Team',
  loadError: 'Couldn’t load the timeline. Check your connection and try again.',
  emptyTeam: 'No one is in the team yet. Add people to plan their months.',
  addPeople: 'Add people',
  daysOf: (available: string) => `days / ${available} available`,
  utilised: 'utilised',
  over: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} over`,
  leave: (days: number) => `${days} ${days === 1 ? 'day' : 'days'} leave`,
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  weekdays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
  weekdaysShort: ['M', 'T', 'W', 'T', 'F', 'S', 'S'],
  legend: {
    assigned: 'Assigned',
    over: 'Over 100%',
    leave: 'Leave',
    free: 'Free',
    today: 'Today is outlined',
  },
  flag: { overloaded: 'Over', on_leave: 'Leave' },
  tasksThisMonth: 'Tasks this month',
  noTasks: 'No tasks assigned. Free for new work.',
  thisMonth: 'This month',
  meters: { utilisation: 'Utilisation', leave: 'Leave', free: 'Free days' },
  pickDayHint: 'Pick a day to see what is on it.',
  noTasksOnDay: 'Nothing assigned on this day.',
  closeDay: 'Close day',
} as const;

/** Entry stagger of the day cells (motion spec #11: 15 ms per day). */
export const DAY_STAGGER_MS = 15;
