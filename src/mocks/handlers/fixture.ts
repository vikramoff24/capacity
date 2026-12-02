import { nov2026 } from '@/db/nov-2026';
import { SEED } from '@/db/seed-constants';
import type { SettingsData } from '@/features/settings/types/settings-view';
import { type TeamData, teamDataFromInput, type TeamInfo } from '@/lib/team-data';

/**
 * The data the MSW handlers answer with: the November 2026 fixture (team "Frontend", six developers, today
 * 10 Nov) and, for the `empty` scenario, the same team with no people, leave or work items.
 */
export const MOCK_TEAM: TeamInfo = {
  id: '7d3c9c1e-0000-4000-8000-00000000f00d',
  name: SEED.teamName,
  timezone: 'Asia/Kolkata',
};
const MOCK_CALENDAR_ID = '7d3c9c1e-0000-4000-8000-0000000ca1e0';

export const fixtureTeamData = (): TeamData => teamDataFromInput(nov2026, MOCK_TEAM);

export const emptyTeamData = (): TeamData =>
  teamDataFromInput({ ...nov2026, people: [], leaves: [], workItems: [], allocations: [] }, MOCK_TEAM);

/** What the Settings route reads from the database, for the team in `data`. */
export function settingsDataFor({ team, input }: TeamData): SettingsData {
  return {
    today: input.today,
    team: {
      id: team.id,
      name: team.name,
      timezone: team.timezone,
      workingWeekdays: input.calendar.workingWeekdays,
      hoursPerDay: input.calendar.hoursPerDay,
      skills: [],
    },
    peopleCount: input.people.filter((p) => p.active).length,
    holidayCalendar: { id: MOCK_CALENDAR_ID, name: SEED.calendarName },
    holidays: input.calendar.holidays,
    stateMappings: [],
    reduceMotion: false,
  };
}
