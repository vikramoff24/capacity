// @vitest-environment jsdom
/** Targeted component tests for People QA fixes (#11b deactivate/reactivate, #30 search height, #31 dialog focus). */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildPeopleView, PeopleScreen } from '@/features/people';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';
import { teamDataFromInput } from '@/lib/team-data';

import { setMediaQuery } from '../../components/dom-setup';
import { renderScreen } from '../../components/screens-harness';
import { nov2026 } from '../../fixtures/nov-2026';

const createPerson = vi.hoisted(() => vi.fn());
const updatePerson = vi.hoisted(() => vi.fn());
vi.mock('@/features/people/actions/people-actions', () => ({ createPerson, updatePerson }));
const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

beforeEach(() => {
  setMediaQuery(DESKTOP_MEDIA_QUERY, true);
  createPerson.mockReset().mockResolvedValue({ ok: true, data: { id: 'p-new' } });
  updatePerson.mockReset().mockResolvedValue({ ok: true, data: { id: 'yasir' } });
  toastSuccess.mockReset();
});

describe('PeopleScreen QA fixes', () => {
  it('supports deactivating and reactivating a team member and filtering Inactive', async () => {
    const withInactive = teamDataFromInput(
      {
        ...nov2026,
        people: nov2026.people.map((p) => (p.id === 'yasir' ? { ...p, active: false } : p)),
      },
      { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' },
    );
    renderScreen(<PeopleScreen />, {
      handlers: [http.get('*/api/v1/people', () => HttpResponse.json(buildPeopleView(withInactive)))],
    });
    const table = await screen.findByRole('table', { name: 'Team members' });
    expect(within(table).queryByRole('link', { name: 'Yasir' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'All 5' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Inactive 1' }));
    expect(within(table).getByRole('link', { name: 'Yasir' })).toBeInTheDocument();
    expect(within(table).getByText('Inactive')).toBeInTheDocument();

    await userEvent.click(within(table).getByRole('button', { name: 'Edit Yasir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit person' });
    const activeSwitch = within(dialog).getByRole('switch', { name: /Active/i });
    expect(activeSwitch).toHaveAttribute('aria-checked', 'false');
    await userEvent.click(activeSwitch);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updatePerson).toHaveBeenCalledWith(expect.objectContaining({ id: 'yasir', isActive: true })),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('deactivates an active person from Edit person dialog', async () => {
    renderScreen(<PeopleScreen />);
    const table = await screen.findByRole('table', { name: 'Team members' });
    await userEvent.click(within(table).getByRole('button', { name: 'Edit Vaibhav' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit person' });
    const activeSwitch = within(dialog).getByRole('switch', { name: /Active/i });
    expect(activeSwitch).toHaveAttribute('aria-checked', 'true');
    await userEvent.click(activeSwitch);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() =>
      expect(updatePerson).toHaveBeenCalledWith(expect.objectContaining({ id: 'vaibhav', isActive: false })),
    );
  });

  it('still requires Azure DevOps email when editing a linked member who already has one', async () => {
    const withLinked = teamDataFromInput(nov2026, { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' });
    withLinked.people.set('vaibhav', {
      email: null,
      role: null,
      skills: [],
      adoIdentity: 'vaibhav@example.com',
    });
    renderScreen(<PeopleScreen />, {
      handlers: [http.get('*/api/v1/people', () => HttpResponse.json(buildPeopleView(withLinked)))],
    });
    const table = await screen.findByRole('table', { name: 'Team members' });
    await userEvent.click(within(table).getByRole('button', { name: 'Edit Vaibhav' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit person' });
    await userEvent.clear(within(dialog).getByLabelText('Azure DevOps email'));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await within(dialog).findByText('Enter an Azure DevOps email')).toBeInTheDocument();
    expect(updatePerson).not.toHaveBeenCalled();
  });

  it('restores focus cleanly outside any aria-hidden ancestor after submitting and closing PersonDialog', async () => {
    renderScreen(<PeopleScreen />);
    await screen.findByRole('table', { name: 'Team members' });
    const addButton = screen.getByRole('button', { name: 'Add person' });
    await userEvent.click(addButton);
    const dialog = await screen.findByRole('dialog', { name: 'Add person' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Meera');
    await userEvent.type(within(dialog).getByLabelText('Azure DevOps email'), 'meera@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(addButton).toHaveFocus());
    expect(addButton.closest('[aria-hidden="true"]')).toBeNull();
  });

  it('gives the mobile Search people input at least 44px height (min-h-11)', async () => {
    setMediaQuery(DESKTOP_MEDIA_QUERY, false);
    renderScreen(<PeopleScreen />);
    await screen.findByRole('list', { name: 'Team members' });
    const search = screen.getByRole('searchbox', { name: 'Search people' });
    expect(search.className).toContain('min-h-11');
  });
});
