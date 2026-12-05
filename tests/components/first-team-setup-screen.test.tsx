// @vitest-environment jsdom
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LazyFirstTeamSetupScreen as FirstTeamSetupScreen } from '@/features/onboarding';

import { renderScreen } from './view-harness';

import './dom-setup';

const mocks = vi.hoisted(() => ({
  createFirstTeam: vi.fn(),
  router: { push: vi.fn(), refresh: vi.fn() },
  detectTimeZone: vi.fn(() => 'Asia/Kolkata'),
}));

vi.mock('@/features/onboarding/actions/create-team-action', () => ({
  createFirstTeam: mocks.createFirstTeam,
}));
vi.mock('next/navigation', () => ({
  useRouter: () => mocks.router,
}));
vi.mock('@/lib/timezone', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/timezone')>()),
  detectTimeZone: mocks.detectTimeZone,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });

describe('FirstTeamSetupScreen', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.detectTimeZone.mockReturnValue('Asia/Kolkata');
    mocks.createFirstTeam.mockResolvedValue(ok({ id: 'team-1', created: true }));
  });

  it('renders accessible form controls with defaults', async () => {
    renderScreen(<FirstTeamSetupScreen />);

    expect(await screen.findByRole('heading', { level: 1, name: 'Set up your team' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Your first team' })).toBeInTheDocument();
    expect(screen.getByLabelText('Team name')).toHaveValue('');

    const week = screen.getByRole('group', { name: 'Working week' });
    expect(within(week).getByRole('button', { name: 'Mon' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(week).getByRole('button', { name: 'Fri' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(week).getByRole('button', { name: 'Sat' })).toHaveAttribute('aria-pressed', 'false');
    expect(within(week).getByRole('button', { name: 'Sun' })).toHaveAttribute('aria-pressed', 'false');

    expect(screen.getByText('8')).toBeInTheDocument();
    expect(screen.getByLabelText('Time zone')).toHaveValue('Asia/Kolkata');
    expect(screen.getByLabelText('New skill')).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Create team' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Create & import tracker' })).toBeEnabled();
  });

  it('includes a browser-detected timezone outside the preset list', async () => {
    mocks.detectTimeZone.mockReturnValue('Europe/Berlin');
    renderScreen(<FirstTeamSetupScreen />);

    await waitFor(() => expect(screen.getByLabelText('Time zone')).toHaveValue('Europe/Berlin'));
    expect(screen.getByRole('option', { name: 'Europe/Berlin' })).toBeInTheDocument();
  });

  it('normalizes legacy Asia/Calcutta browser timezone to Asia/Kolkata without duplicating India', async () => {
    mocks.detectTimeZone.mockReturnValue('Asia/Calcutta');
    renderScreen(<FirstTeamSetupScreen />);

    const select = await screen.findByLabelText('Time zone');
    await waitFor(() => expect(select).toHaveValue('Asia/Kolkata'));
    expect(screen.queryByRole('option', { name: /Calcutta/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole('option', { name: /Kolkata/i })).toHaveLength(1);
  });

  it('shows a validation error on blank team name without submitting', async () => {
    const user = userEvent.setup();
    renderScreen(<FirstTeamSetupScreen />);

    await user.click(await screen.findByRole('button', { name: 'Create team' }));

    expect(await screen.findByText('Enter a team name')).toBeInTheDocument();
    expect(screen.getByLabelText('Team name')).toHaveAttribute('aria-invalid', 'true');
    expect(mocks.createFirstTeam).not.toHaveBeenCalled();
  });

  it('toggles working days, steps hours, manages skills and submits the configured team', async () => {
    const user = userEvent.setup();
    const { client } = renderScreen(<FirstTeamSetupScreen />);
    client.setQueryData(['overview', 'current', null], { stale: true });

    await user.type(await screen.findByLabelText('Team name'), 'Frontend');
    await user.click(screen.getByRole('button', { name: 'Fri' }));
    await user.click(screen.getByRole('button', { name: 'Sat' }));
    await user.click(screen.getByRole('button', { name: 'More hours' }));
    expect(screen.getByText('8.5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Fewer hours' }));
    await user.click(screen.getByRole('button', { name: 'Fewer hours' }));
    expect(screen.getByText('7.5')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Time zone'), 'America/New_York');
    await user.type(screen.getByLabelText('New skill'), 'React{Enter}');
    await user.type(screen.getByLabelText('New skill'), 'TypeScript');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.click(screen.getByRole('button', { name: 'Remove React' }));

    await user.click(screen.getByRole('button', { name: 'Create team' }));

    await waitFor(() => expect(mocks.createFirstTeam).toHaveBeenCalledTimes(1));
    expect(mocks.createFirstTeam).toHaveBeenCalledWith({
      name: 'Frontend',
      timezone: 'America/New_York',
      workingWeekdays: [1, 2, 3, 4, 6],
      hoursPerDay: 7.5,
      skills: ['TypeScript'],
    });
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith('/'));
    expect(client.getQueryData(['overview', 'current', null])).toBeUndefined();
    expect(mocks.router.refresh).toHaveBeenCalledTimes(1);
  });

  it('navigates to /settings/import when Create & import tracker is chosen', async () => {
    const user = userEvent.setup();
    renderScreen(<FirstTeamSetupScreen />);

    await user.type(await screen.findByLabelText('Team name'), 'Platform');
    await user.click(screen.getByRole('button', { name: 'Create & import tracker' }));

    await waitFor(() => expect(mocks.createFirstTeam).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(mocks.router.push).toHaveBeenCalledWith('/settings/import'));
    expect(mocks.router.refresh).toHaveBeenCalledTimes(1);
  });

  it('shows an error alert and stays on onboarding when creation fails', async () => {
    const user = userEvent.setup();
    mocks.createFirstTeam.mockResolvedValue({
      ok: false,
      code: 'UNEXPECTED',
      message: 'Something went wrong. Try again in a moment.',
    });
    renderScreen(<FirstTeamSetupScreen />);

    await user.type(await screen.findByLabelText('Team name'), 'Platform');
    await user.click(screen.getByRole('button', { name: 'Create team' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Something went wrong. Try again in a moment.',
    );
    expect(mocks.router.push).not.toHaveBeenCalled();
  });
});
