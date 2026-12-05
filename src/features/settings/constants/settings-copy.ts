/** Every string the Settings screen shows (docs/engineering-standards.md § 6: copy lives with the feature). */
export const SETTINGS_COPY = {
  title: 'Settings',
  loadError: 'Couldn’t load settings.',
  team: {
    title: (name: string) => `Team · ${name}`,
    people: (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`,
    workingWeek: 'Working week',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    dayNames: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    hours: 'Hours in a working day',
    hoursHint: 'Used when hours are switched on later',
    fewerHours: 'Fewer hours',
    moreHours: 'More hours',
    skills: 'Skills',
    addSkill: '+ Add skill',
    newSkill: 'New skill',
    saveSkill: 'Add',
    removeSkill: (skill: string) => `Remove ${skill}`,
    holidayCalendar: 'Holiday calendar',
    noCalendar: 'None yet · add holidays on Leave',
    saved: 'Saved · every figure updated',
  },
  ado: {
    title: 'Azure DevOps',
    status: {
      connected: 'Connected',
      expiring: 'Token expiring',
      stopped: 'Sync stopped',
      none: 'Not connected',
    },
    expiring: (days: number, date: string) =>
      `Your token expires in ${days} ${days === 1 ? 'day' : 'days'} (${date}). Replace it before then to keep syncing.`,
    stopped: (lastSynced: string | null) =>
      `Sync stopped${lastSynced ? ` (last synced ${lastSynced})` : ''}: the token expired or was revoked. Your plans are safe, and nothing is read from Azure DevOps until you replace it.`,
    replaceToken: 'Replace token',
    syncNow: 'Sync now',
    syncing: 'Syncing…',
    synced: (ago: string) => `Synced ${ago} · checks every 5 min`,
    neverSynced: 'Not synced yet · checks every 5 min',
    justNow: 'just now',
    minutesAgo: (n: number) => `${n} min ago`,
    hoursAgo: (n: number) => `${n} h ago`,
    recent: 'Recent syncs',
    noRuns: 'No syncs yet.',
    run: {
      created: (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'} created`,
      updated: (n: number) => `${n} ${n === 1 ? 'task' : 'tasks'} updated`,
      synced: (created: number, updated: number) =>
        `${created + updated} ${created + updated === 1 ? 'task' : 'tasks'} synced (${created} created, ${updated} updated)`,
      none: 'No changes',
      missing: (n: number) => ` · ${n} missing`,
      partial: ' · some skipped',
      failed: 'Failed',
      failedWith: (reason: string) => `Failed · ${reason}`,
      running: 'Running…',
    },
    partialNotice:
      'The latest sync skipped one or more tasks (missing or invalid dates, or unmapped assignee).',
    errorReasons: {
      UNAUTHORIZED: 'token rejected',
      FORBIDDEN: 'access denied',
      NOT_FOUND: 'organisation not found',
      RATE_LIMITED: 'rate limited',
      UNAVAILABLE: 'unavailable',
      BAD_RESPONSE: 'bad response',
      UNEXPECTED: 'unexpected error',
    },
    tiles: {
      plansWith: 'Plans with',
      tasksOnly: 'Tasks only',
      writesBack: 'Writes back',
      readOnly: 'Read-only in this version',
      dateFields: 'Date fields',
      defaultDates: 'Start Date / End Date',
      token: 'Token',
      tokenValue: (last4: string, expiry: string) => `•••• ${last4} · expires ${expiry}`,
      expired: (last4: string) => `•••• ${last4} · expired`,
    },
    jira: 'Jira',
    comingLater: 'Coming later',
    disconnect: 'Disconnect',
    disconnectTitle: 'Disconnect Azure DevOps?',
    disconnectBody:
      'The saved token and the sync history are deleted. Synced tasks stay in the app; they stop updating.',
    disconnectConfirm: 'Disconnect',
    cancel: 'Cancel',
    disconnected: 'Azure DevOps disconnected',
    mockMode: 'Mock mode: Azure DevOps is simulated',
    syncResult: (created: number, updated: number) => {
      if (created > 0 && updated > 0) return `Synced · ${created} created, ${updated} updated`;
      if (created > 0) return `Synced · ${created} ${created === 1 ? 'task' : 'tasks'} created`;
      if (updated > 0) return `Synced · ${updated} ${updated === 1 ? 'task' : 'tasks'} updated`;
      return 'Synced · no changes';
    },
    syncRunning: 'A sync is already running',
  },
  connectionForm: {
    intro:
      'Connect your Azure DevOps organisation to sync dated Tasks assigned to team members. The app only reads.',
    organizationUrl: 'Organisation URL',
    startField: 'Start date field',
    endField: 'End date field',
    dateFieldsHint: 'Matches the Start Date and End Date fields in an Azure DevOps Task.',
    token: 'Personal access token',
    tokenPlaceholder: 'Paste your token',
    tokenHint:
      'Create it in Azure DevOps → User settings → Personal access tokens, for this organisation only. Scope: Work Items · Read & write (read is enough today; write is for later). Stored encrypted and never shown again.',
    tokenExpiresOn: 'Token expiry date',
    expiryHint: 'The date Azure DevOps showed when you created the token.',
    test: 'Test connection',
    testing: 'Testing…',
    tested: (name: string, n: number) => `Connected as ${name} · ${n} ${n === 1 ? 'Task' : 'Tasks'} found`,
    save: 'Save & sync',
    saveToken: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    saved: 'Connected · syncing now',
    tokenReplaced: 'Token replaced · syncing again',
    testFirst: 'Test the connection first.',
  },
  states: {
    title: 'State mapping',
    intro:
      'Each Azure DevOps state counts as one of four groups. Done and Removed stop counting toward load.',
    category: (state: string) => `Group for ${state}`,
    categories: { not_started: 'Not started', in_progress: 'In progress', done: 'Done', removed: 'Removed' },
    saved: 'Saved · applies from the next sync or import',
    addState: '+ Add state',
    addFormLabel: 'Add state',
    stateName: 'State name',
    statePlaceholder: 'e.g. Code Review',
    groupLabel: 'Group',
    addSubmit: 'Add',
    adding: 'Adding…',
    cancelAdd: 'Cancel',
    emptyError: 'Enter an Azure DevOps state name.',
    duplicateError: 'That state is already mapped. Change it in the list above.',
    added: 'Added · applies from the next sync or import',
  },
  appearance: {
    title: 'Appearance',
    theme: 'Theme',
    modes: { light: 'Light', dark: 'Dark', system: 'System' },
    reduceMotion: 'Reduce motion',
    reduceMotionHint: 'Turns off count-ups, confetti and blur',
  },
  importCard: {
    title: 'Import',
    body: 'Bring in the Excel tracker or an Azure DevOps query export (CSV). You see every problem before anything is saved.',
    open: 'Import a file',
  },
} as const;

/** Hours in a working day step by half an hour between these bounds (canvas stepper). */
export const HOURS_STEP = 0.5;
export const MIN_HOURS = 4;
export const MAX_HOURS = 12;

/** The connection card shows how many days until the token expires from this many days out. */
export const MS_PER_MINUTE = 60_000;
export const MINUTES_PER_HOUR = 60;
