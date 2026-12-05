// @vitest-environment jsdom
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildSettingsView } from '@/features/settings';

import { TeamCard } from '../../../src/features/settings/components/team-card';
import { renderScreen } from '../../components/view-harness';

import '../../components/dom-setup';

const mocks = vi.hoisted(() => ({
  saveTeamSettings: vi.fn(),
}));

vi.mock('../../../src/features/settings/actions/team-settings-actions', () => ({
  saveTeamSettings: mocks.saveTeamSettings,
}));

const makeView = (timezone = 'Asia/Kolkata', name = 'Frontend') =>
  buildSettingsView({
    today: '2026-11-10',
    team: {
      id: '00000000-0000-4000-8000-000000000001',
      name,
      timezone,
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      skills: ['React', 'TypeScript'],
    },
    peopleCount: 6,
    holidayCalendar: { id: 'cal', name: 'India – Karnataka' },
    holidays: [],
    stateMappings: [],
    reduceMotion: false,
    connection: null,
  });

describe('TeamCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.saveTeamSettings.mockResolvedValue({ ok: true, data: { id: 'team-1' } });
  });

  it('edits and saves the team name and shows validation error on blank name', async () => {
    const user = userEvent.setup();
    renderScreen(<TeamCard view={makeView()} />);

    const nameInput = screen.getByLabelText('Team name');
    expect(nameInput).toHaveValue('Frontend');

    const saveNameButton = screen.getByRole('button', { name: 'Save team name' });
    expect(saveNameButton).toBeDisabled();
    expect(saveNameButton).toHaveClass('min-h-11');

    await user.clear(nameInput);
    expect(saveNameButton).toBeEnabled();
    await user.click(saveNameButton);
    expect(await screen.findByText('Enter a team name')).toBeInTheDocument();
    expect(mocks.saveTeamSettings).not.toHaveBeenCalled();

    await user.type(nameInput, 'Platform');
    await user.click(saveNameButton);
    await waitFor(() =>
      expect(mocks.saveTeamSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Platform',
          timezone: 'Asia/Kolkata',
          workingWeekdays: [1, 2, 3, 4, 5],
          hoursPerDay: 8,
          skills: ['React', 'TypeScript'],
        }),
      ),
    );
  });

  it('renders a timezone selector, normalizes Asia/Calcutta, and saves on change', async () => {
    const user = userEvent.setup();
    renderScreen(<TeamCard view={makeView('Asia/Calcutta')} />);

    const select = screen.getByLabelText('Time zone');
    expect(select).toHaveValue('Asia/Kolkata');
    expect(screen.queryByRole('option', { name: /Calcutta/i })).not.toBeInTheDocument();

    await user.selectOptions(select, 'America/New_York');
    await waitFor(() =>
      expect(mocks.saveTeamSettings).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Frontend',
          timezone: 'America/New_York',
        }),
      ),
    );
  });

  it('gives Remove <skill> buttons a 44×44px touch target', () => {
    renderScreen(<TeamCard view={makeView()} />);
    const removeReact = screen.getByRole('button', { name: 'Remove React' });
    expect(removeReact).toHaveClass('size-11');
  });
});
