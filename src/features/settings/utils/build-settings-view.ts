import { DEFAULT_STATE_MAP } from '@/lib/domain';

import type { SettingsData, SettingsView } from '../types/settings-view';

/** The organisation's state mappings plus every default it has not overridden, defaults first. */
function stateMappings(own: SettingsData['stateMappings']): SettingsView['stateMappings'] {
  const overridden = new Set(own.map((m) => m.rawState.toLowerCase()));
  const defaults = Object.entries(DEFAULT_STATE_MAP)
    .filter(([rawState]) => !overridden.has(rawState.toLowerCase()))
    .map(([rawState, category]) => ({ rawState, category, isDefault: true }));
  const custom = [...own]
    .sort((a, b) => a.rawState.localeCompare(b.rawState))
    .map((m) => ({ ...m, isDefault: false }));
  return [...defaults, ...custom];
}

/** The Settings screen (canvas "Settings"): working week, hours, skills, holidays, state mapping, motion. */
export function buildSettingsView(settings: SettingsData): SettingsView {
  return {
    today: settings.today,
    team: {
      ...settings.team,
      workingWeekdays: [...settings.team.workingWeekdays].sort((a, b) => a - b),
      peopleCount: settings.peopleCount,
    },
    holidayCalendar: settings.holidayCalendar,
    holidays: [...settings.holidays].sort((a, b) => a.date.localeCompare(b.date)),
    stateMappings: stateMappings(settings.stateMappings),
    user: { reduceMotion: settings.reduceMotion },
    connection: settings.connection ?? null,
  };
}
