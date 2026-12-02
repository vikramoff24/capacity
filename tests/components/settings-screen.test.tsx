// @vitest-environment jsdom
/** The Settings screen (canvas "Settings"): team, the Azure DevOps card in every state, mapping, appearance. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildSettingsView, type ConnectionView, SettingsScreen } from '@/features/settings';

import { renderScreen, serveView } from './view-harness';

import './dom-setup';

const actions = vi.hoisted(() => ({
  ado: {
    testAzureDevOpsConnection: vi.fn(),
    saveAzureDevOpsConnection: vi.fn(),
    replaceAzureDevOpsToken: vi.fn(),
    disconnectAzureDevOps: vi.fn(),
  },
  settings: { updateTeamSettings: vi.fn(), setStateMapping: vi.fn(), setUserSettings: vi.fn() },
  sync: { syncNow: vi.fn() },
  router: { refresh: vi.fn() },
  theme: { theme: 'system', setTheme: vi.fn() },
}));
vi.mock('@/features/settings/actions/azure-devops-actions', () => actions.ado);
vi.mock('@/features/settings/actions/settings-actions', () => actions.settings);
vi.mock('@/features/settings/actions/sync-now-action', () => actions.sync);
vi.mock('next/navigation', () => ({ useRouter: () => actions.router }));
vi.mock('next-themes', () => ({ useTheme: () => actions.theme }));

const TEAM_ID = '00000000-0000-4000-8000-000000000001';
const CONNECTION: ConnectionView = {
  organizationUrl: 'https://dev.azure.com/acme',
  project: 'Acme',
  areaPath: 'Acme\\Frontend',
  tokenLast4: 'abcd',
  tokenExpiresOn: '2027-02-28',
  status: 'connected',
  startField: 'Microsoft.VSTS.Scheduling.StartDate',
  endField: 'Microsoft.VSTS.Scheduling.FinishDate',
  useIterationDates: true,
  lastSuccessAt: new Date(Date.now() - 2 * 60_000).toISOString(),
  lastErrorCode: null,
  recentRuns: [
    {
      id: 'r1',
      startedAt: '2026-11-10T17:32:00.000Z',
      finishedAt: '2026-11-10T17:32:03.000Z',
      trigger: 'schedule',
      outcome: 'ok',
      created: 0,
      updated: 3,
      markedMissing: 0,
      errorCode: null,
    },
    {
      id: 'r2',
      startedAt: '2026-11-10T17:27:00.000Z',
      finishedAt: '2026-11-10T17:27:01.000Z',
      trigger: 'schedule',
      outcome: 'ok',
      created: 0,
      updated: 0,
      markedMissing: 0,
      errorCode: null,
    },
  ],
};

const viewWith = (connection: ConnectionView | null) =>
  buildSettingsView({
    today: '2026-11-10',
    team: {
      id: TEAM_ID,
      name: 'Frontend',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      skills: ['React', 'TypeScript'],
    },
    peopleCount: 6,
    holidayCalendar: { id: 'cal', name: 'India – Karnataka' },
    holidays: [],
    stateMappings: [],
    reduceMotion: false,
    connection,
  });

const adoCard = () => screen.getByRole('region', { name: 'Azure DevOps' });
const ok = <T,>(data: T) => ({ ok: true, data });

beforeEach(() => {
  for (const fn of [
    ...Object.values(actions.ado),
    ...Object.values(actions.settings),
    actions.sync.syncNow,
  ]) {
    fn.mockResolvedValue(ok({ id: 'x' }));
  }
  actions.sync.syncNow.mockResolvedValue(
    ok({ status: 'ok', created: 0, updated: 2, markedMissing: 0, problems: 0 }),
  );
});

describe('SettingsScreen · Azure DevOps', () => {
  it('shows a connected card: read-only tiles, the token’s last 4 only, the status and recent syncs', async () => {
    serveView('settings', viewWith(CONNECTION));
    renderScreen(<SettingsScreen />);
    await screen.findByRole('region', { name: 'Azure DevOps' });
    const card = adoCard();
    expect(within(card).getByText('Connected')).toBeInTheDocument();
    expect(within(card).getByText('Read-only in this version')).toBeInTheDocument();
    expect(within(card).getByText('•••• abcd · expires 28 Feb 2027')).toBeInTheDocument();
    expect(within(card).getByText('Synced 2 min ago · checks every 5 min')).toBeInTheDocument();
    expect(within(card).getByText('23:02')).toBeInTheDocument();
    expect(within(card).getByText('3 tasks updated')).toBeInTheDocument();
    expect(within(card).getByText('No changes')).toBeInTheDocument();
    expect(card.querySelector('input[type="password"]')).toBeNull();
  });

  it('warns 14 days before the token expires', async () => {
    serveView('settings', viewWith({ ...CONNECTION, status: 'expiring', tokenExpiresOn: '2026-11-19' }));
    renderScreen(<SettingsScreen />);
    expect(
      await screen.findByText(/^Your token expires in 9 days \(19 Nov\)\. Replace it before then/),
    ).toBeInTheDocument();
  });

  it('connects: Save & sync waits for a passing test of the same values, then saves and syncs', async () => {
    const user = userEvent.setup();
    serveView('settings', viewWith(null));
    actions.ado.testAzureDevOpsConnection.mockResolvedValue(ok({ displayName: 'Vikram', taskCount: 11 }));
    renderScreen(<SettingsScreen />);
    await screen.findByText('Not connected');
    const card = adoCard();
    const save = within(card).getByRole('button', { name: 'Save & sync' });
    expect(save).toBeDisabled();
    await user.type(within(card).getByLabelText('Organisation URL'), 'https://dev.azure.com/acme');
    await user.type(within(card).getByLabelText('Project'), 'Acme');
    await user.type(within(card).getByLabelText('Area path'), 'Acme\\Frontend');
    await user.type(within(card).getByLabelText('Personal access token'), 'secret-token-wxyz');
    await user.type(within(card).getByLabelText('Token expiry date'), '2027-02-28');
    await user.click(within(card).getByRole('button', { name: 'Test connection' }));
    expect(await within(card).findByText('Connected as Vikram · 11 Tasks found')).toBeInTheDocument();
    expect(save).toBeEnabled();
    await user.click(save);
    await waitFor(() => expect(actions.ado.saveAzureDevOpsConnection).toHaveBeenCalled());
    expect(actions.ado.saveAzureDevOpsConnection.mock.calls[0]?.[0]).toMatchObject({
      teamId: TEAM_ID,
      organizationUrl: 'https://dev.azure.com/acme',
      token: 'secret-token-wxyz',
      tokenExpiresOn: '2027-02-28',
    });
    await waitFor(() => expect(actions.sync.syncNow).toHaveBeenCalled());
  });

  it('shows the test’s error and keeps Save disabled when the token is refused', async () => {
    const user = userEvent.setup();
    serveView('settings', viewWith(null));
    actions.ado.testAzureDevOpsConnection.mockResolvedValue({
      ok: false,
      code: 'UNAUTHORIZED',
      message: "Azure DevOps didn't accept the token.",
    });
    renderScreen(<SettingsScreen />);
    await screen.findByText('Not connected');
    const card = adoCard();
    await user.type(within(card).getByLabelText('Organisation URL'), 'https://dev.azure.com/acme');
    await user.type(within(card).getByLabelText('Project'), 'Acme');
    await user.type(within(card).getByLabelText('Area path'), 'Acme');
    await user.type(within(card).getByLabelText('Personal access token'), 'bad');
    await user.click(within(card).getByRole('button', { name: 'Test connection' }));
    expect(await within(card).findByRole('alert')).toHaveTextContent("Azure DevOps didn't accept the token.");
    expect(within(card).getByRole('button', { name: 'Save & sync' })).toBeDisabled();
  });

  it('Sync now with a revoked token turns the card to “Sync stopped”; replacing the token reconnects it', async () => {
    const user = userEvent.setup();
    let current: ConnectionView = CONNECTION;
    serveView('settings', () => viewWith(current));
    actions.sync.syncNow.mockImplementation(async () => {
      current = { ...CONNECTION, status: 'stopped', lastErrorCode: 'UNAUTHORIZED' };
      return { ok: false, code: 'UNAUTHORIZED', message: 'Syncing has stopped.' };
    });
    renderScreen(<SettingsScreen />);
    await user.click(await screen.findByRole('button', { name: 'Sync now' }));
    expect(await within(adoCard()).findByText('Sync stopped')).toBeInTheDocument();
    expect(within(adoCard()).getByRole('alert')).toHaveTextContent(/^Sync stopped/);

    actions.ado.testAzureDevOpsConnection.mockResolvedValue(ok({ displayName: 'Vikram', taskCount: 11 }));
    actions.ado.replaceAzureDevOpsToken.mockImplementation(async () => {
      current = CONNECTION;
      return ok(null);
    });
    actions.sync.syncNow.mockResolvedValue(
      ok({ status: 'ok', created: 0, updated: 0, markedMissing: 0, problems: 0 }),
    );
    await user.click(within(adoCard()).getAllByRole('button', { name: 'Replace token' })[0]!);
    const form = within(adoCard()).getByRole('form', { name: 'Replace token' });
    const token = within(form).getByLabelText('Personal access token');
    expect(token).toHaveValue('');
    await user.type(token, 'new-token-9876');
    await user.type(within(form).getByLabelText('Token expiry date'), '2027-05-31');
    await user.click(within(form).getByRole('button', { name: 'Test connection' }));
    await within(form).findByText('Connected as Vikram · 11 Tasks found');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(actions.ado.replaceAzureDevOpsToken).toHaveBeenCalledWith({
        teamId: TEAM_ID,
        token: 'new-token-9876',
        tokenExpiresOn: '2027-05-31',
      }),
    );
    expect(await within(adoCard()).findByText('Connected')).toBeInTheDocument();
  });

  it('disconnects after confirming', async () => {
    const user = userEvent.setup();
    serveView('settings', viewWith(CONNECTION));
    renderScreen(<SettingsScreen />);
    await user.click(await screen.findByRole('button', { name: 'Disconnect' }));
    const dialog = await screen.findByRole('dialog', { name: 'Disconnect Azure DevOps?' });
    await user.click(within(dialog).getByRole('button', { name: 'Disconnect' }));
    await waitFor(() => expect(actions.ado.disconnectAzureDevOps).toHaveBeenCalledWith({ teamId: TEAM_ID }));
  });
});

describe('SettingsScreen · team, mapping and appearance', () => {
  beforeEach(() => serveView('settings', viewWith(null)));

  it('saves the working week when Friday is switched off', async () => {
    const user = userEvent.setup();
    renderScreen(<SettingsScreen />);
    const friday = await screen.findByRole('button', { name: 'Friday' });
    expect(friday).toHaveAttribute('aria-pressed', 'true');
    await user.click(friday);
    await waitFor(() => expect(actions.settings.updateTeamSettings).toHaveBeenCalled());
    expect(actions.settings.updateTeamSettings.mock.calls[0]?.[0]).toMatchObject({
      workingWeekdays: [1, 2, 3, 4],
      hoursPerDay: 8,
      timezone: 'Asia/Kolkata',
    });
  });

  it('refuses a week with no working day', async () => {
    const user = userEvent.setup();
    serveView('settings', { ...viewWith(null), team: { ...viewWith(null).team, workingWeekdays: [1] } });
    renderScreen(<SettingsScreen />);
    await user.click(await screen.findByRole('button', { name: 'Monday' }));
    expect(await screen.findByText('Pick at least one working day')).toBeInTheDocument();
    expect(actions.settings.updateTeamSettings).not.toHaveBeenCalled();
  });

  it('steps hours and adds a skill', async () => {
    const user = userEvent.setup();
    renderScreen(<SettingsScreen />);
    await user.click(await screen.findByRole('button', { name: 'More hours' }));
    await waitFor(() =>
      expect(actions.settings.updateTeamSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ hoursPerDay: 8.5 }),
      ),
    );
    await user.click(screen.getByRole('button', { name: '+ Add skill' }));
    await user.type(screen.getByLabelText('New skill'), 'Accessibility{Enter}');
    await waitFor(() =>
      expect(actions.settings.updateTeamSettings).toHaveBeenLastCalledWith(
        expect.objectContaining({ skills: ['React', 'TypeScript', 'Accessibility'] }),
      ),
    );
  });

  it('maps a state, picks a theme and turns on Reduce motion', async () => {
    const user = userEvent.setup();
    renderScreen(<SettingsScreen />);
    await user.selectOptions(await screen.findByLabelText('Group for Resolved'), 'in_progress');
    await waitFor(() =>
      expect(actions.settings.setStateMapping).toHaveBeenCalledWith({
        rawState: 'Resolved',
        category: 'in_progress',
      }),
    );
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(actions.theme.setTheme).toHaveBeenCalledWith('dark');
    await user.click(screen.getByRole('switch', { name: /Reduce motion/ }));
    await waitFor(() =>
      expect(actions.settings.setUserSettings).toHaveBeenCalledWith({ reduceMotion: true }),
    );
    await waitFor(() => expect(actions.router.refresh).toHaveBeenCalled());
  });

  it('shows “Couldn’t load settings.” with Retry', async () => {
    serveView('settings', 'error');
    renderScreen(<SettingsScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load settings.');
  });
});
