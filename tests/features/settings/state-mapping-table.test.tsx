// @vitest-environment jsdom
/** StateMappingTable + AzureDevOpsCard component tests: select id/name a11y, Add state form, problem surfacing. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildSettingsView, type ConnectionView } from '@/features/settings';

import { AzureDevOpsCard } from '../../../src/features/settings/components/azure-devops-card';
import { StateMappingTable } from '../../../src/features/settings/components/state-mapping-table';
import { renderScreen } from '../../components/view-harness';

import '../../components/dom-setup';

const actions = vi.hoisted(() => ({
  settings: {
    updateTeamSettings: vi.fn(),
    setStateMapping: vi.fn(),
    addStateMapping: vi.fn(),
    setUserSettings: vi.fn(),
  },
  sync: { syncNow: vi.fn() },
  ado: {
    testAzureDevOpsConnection: vi.fn(),
    saveAzureDevOpsConnection: vi.fn(),
    replaceAzureDevOpsToken: vi.fn(),
    disconnectAzureDevOps: vi.fn(),
  },
}));
vi.mock('@/features/settings/actions/settings-actions', () => actions.settings);
vi.mock('@/features/settings/actions/sync-now-action', () => actions.sync);
vi.mock('@/features/settings/actions/azure-devops-actions', () => actions.ado);

const TEAM_ID = '00000000-0000-4000-8000-000000000001';

const view = (
  overrides: {
    stateMappings?: { rawState: string; category: 'not_started' | 'in_progress' | 'done' | 'removed' }[];
    connection?: ConnectionView | null;
  } = {},
) =>
  buildSettingsView({
    today: '2026-11-10',
    team: {
      id: TEAM_ID,
      name: 'Frontend',
      timezone: 'Asia/Kolkata',
      workingWeekdays: [1, 2, 3, 4, 5],
      hoursPerDay: 8,
      skills: [],
    },
    peopleCount: 6,
    holidayCalendar: null,
    holidays: [],
    stateMappings: overrides.stateMappings ?? [{ rawState: 'Code Review', category: 'in_progress' }],
    reduceMotion: false,
    connection: overrides.connection ?? null,
  });

beforeEach(() => {
  actions.settings.setStateMapping.mockReset().mockResolvedValue({ ok: true, data: { id: 's1' } });
  actions.settings.addStateMapping.mockReset().mockResolvedValue({ ok: true, data: { id: 's2' } });
  actions.sync.syncNow.mockReset().mockResolvedValue({
    ok: true,
    data: { status: 'ok', created: 0, updated: 0, markedMissing: 0, problems: 0 },
  });
});

describe('StateMappingTable', () => {
  it('gives every select an explicit id and name attribute and 44px height class', () => {
    renderScreen(<StateMappingTable view={view()} />);
    const selects = screen.getAllByRole('combobox');
    expect(selects.length).toBeGreaterThanOrEqual(5);
    const ids = new Set<string>();
    const names = new Set<string>();
    for (const select of selects) {
      const id = select.getAttribute('id');
      const name = select.getAttribute('name');
      expect(id).toBeTruthy();
      expect(name).toBeTruthy();
      ids.add(id!);
      names.add(name!);
      expect(select.className).toContain('h-11');
    }
    expect(ids.size).toBe(selects.length);
    expect(names.size).toBe(selects.length);
  });

  it('adds a custom state mapping through the accessible inline Add state form and invalidates settings', async () => {
    const user = userEvent.setup();
    const { client } = renderScreen(<StateMappingTable view={view()} />);
    const invalidate = vi.spyOn(client, 'invalidateQueries');

    const openBtn = screen.getByRole('button', { name: /\+ Add state/i });
    expect(openBtn.className).toContain('min-h-11');
    await user.click(openBtn);

    const form = screen.getByRole('form', { name: 'Add state' });
    const input = within(form).getByLabelText('State name');
    const categorySelect = within(form).getByLabelText('Group');
    expect(input.getAttribute('id')).toBeTruthy();
    expect(input.getAttribute('name')).toBeTruthy();
    expect(categorySelect.getAttribute('id')).toBeTruthy();
    expect(categorySelect.getAttribute('name')).toBeTruthy();

    // Empty submit shows inline validation error without calling server action.
    await user.click(within(form).getByRole('button', { name: 'Add' }));
    expect(await within(form).findByRole('alert')).toBeInTheDocument();
    expect(actions.settings.addStateMapping).not.toHaveBeenCalled();

    // Valid submit calls addStateMapping and invalidates settings queries.
    await user.type(input, 'UAT');
    await user.selectOptions(categorySelect, 'done');
    await user.click(within(form).getByRole('button', { name: 'Add' }));

    await waitFor(() =>
      expect(actions.settings.addStateMapping).toHaveBeenCalledWith({ rawState: 'UAT', category: 'done' }),
    );
    await waitFor(() =>
      expect(invalidate).toHaveBeenCalledWith(expect.objectContaining({ queryKey: ['settings', 'current'] })),
    );
    expect(screen.queryByRole('form', { name: 'Add state' })).not.toBeInTheDocument();
  });

  it('rejects duplicate state names in the inline Add state form before calling the server', async () => {
    const user = userEvent.setup();
    renderScreen(<StateMappingTable view={view()} />);
    await user.click(screen.getByRole('button', { name: /\+ Add state/i }));
    const form = screen.getByRole('form', { name: 'Add state' });
    await user.type(within(form).getByLabelText('State name'), 'code review');
    await user.click(within(form).getByRole('button', { name: 'Add' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent(/already mapped/i);
    expect(actions.settings.addStateMapping).not.toHaveBeenCalled();
  });
});

describe('AzureDevOpsCard problem surfacing', () => {
  it('surfaces lastErrorCode and partial sync problems when connected', () => {
    const conn: ConnectionView = {
      organizationUrl: 'https://dev.azure.com/acme',
      tokenLast4: 'abcd',
      tokenExpiresOn: '2027-02-28',
      status: 'connected',
      startField: 'Microsoft.VSTS.Scheduling.StartDate',
      endField: 'Custom.EndDate',
      lastSuccessAt: '2026-11-10T09:00:00.000Z',
      lastErrorCode: 'RATE_LIMITED',
      recentRuns: [
        {
          id: 'r1',
          startedAt: '2026-11-10T09:05:00.000Z',
          finishedAt: '2026-11-10T09:05:02.000Z',
          trigger: 'schedule',
          outcome: 'failed',
          created: 0,
          updated: 0,
          markedMissing: 0,
          errorCode: 'RATE_LIMITED',
        },
        {
          id: 'r2',
          startedAt: '2026-11-10T09:00:00.000Z',
          finishedAt: '2026-11-10T09:00:02.000Z',
          trigger: 'schedule',
          outcome: 'partial',
          created: 2,
          updated: 0,
          markedMissing: 0,
          errorCode: null,
        },
      ],
    };
    renderScreen(<AzureDevOpsCard view={view({ connection: conn })} />);
    expect(screen.getByRole('status')).toHaveTextContent(/Azure DevOps is busy right now/i);
    expect(screen.getByText(/2 tasks created · some skipped/i)).toBeInTheDocument();
  });
});
