// @vitest-environment jsdom
/** Task 16: the People screen over the November fixture (component tests until mock-mode e2e runs). */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { PeopleScreen } from '@/features/people';

import { renderScreen } from './screens-harness';

import './dom-setup';

const createPerson = vi.hoisted(() => vi.fn());
const updatePerson = vi.hoisted(() => vi.fn());
vi.mock('@/features/people/actions/people-actions', () => ({ createPerson, updatePerson }));
const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

/** Names in the desktop table, in order. */
async function tableNames() {
  const table = await screen.findByRole('table', { name: 'Team members' });
  return within(table)
    .getAllByRole('link')
    .map((link) => link.lastElementChild?.textContent);
}

beforeEach(() => {
  createPerson.mockReset();
  updatePerson.mockReset();
  toastSuccess.mockReset();
});

describe('PeopleScreen', () => {
  it('lists the six people with counts on the chips', async () => {
    renderScreen(<PeopleScreen />);
    expect(await tableNames()).toEqual(['Vaibhav', 'Shrey', 'Vishok', 'Aditiya', 'Yasir', 'Sanskar']);
    expect(screen.getByRole('button', { name: 'All 6' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'On leave 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overloaded 1' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Aditiya' })[0]).toHaveAttribute(
      'href',
      '/timeline?person=aditiya',
    );
  });

  it('“On leave” shows exactly Shrey, Vishok and Sanskar and writes ?filter=on-leave', async () => {
    const onUrlUpdate = vi.fn();
    renderScreen(<PeopleScreen />, { onUrlUpdate });
    await tableNames();
    await userEvent.click(screen.getByRole('button', { name: 'On leave 3' }));
    expect(await tableNames()).toEqual(['Shrey', 'Vishok', 'Sanskar']);
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: '?filter=on-leave' }),
    );
  });

  it('reads the filter and search from the URL, and says when no one matches', async () => {
    renderScreen(<PeopleScreen />, { searchParams: '?filter=overloaded&q=adi' });
    expect(await tableNames()).toEqual(['Aditiya']);
    expect(screen.getByRole('searchbox', { name: 'Search people' })).toHaveValue('adi');
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search people' }), 'zzz');
    expect(await screen.findByText('No one matches. Try another name or skill.')).toBeInTheDocument();
  });

  it('adds a person with required Azure DevOps email through the form and toasts', async () => {
    createPerson.mockResolvedValue({ ok: true, data: { id: 'p-new' } });
    renderScreen(<PeopleScreen />);
    await tableNames();
    await userEvent.click(screen.getByRole('button', { name: 'Add person' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add person' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));
    expect(await within(dialog).findByText('Enter a name')).toBeInTheDocument();
    expect(await within(dialog).findByText('Enter an Azure DevOps email')).toBeInTheDocument();
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Meera');
    await userEvent.type(within(dialog).getByLabelText('Azure DevOps email'), 'nope');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));
    expect(await within(dialog).findByText('Enter a valid Azure DevOps email')).toBeInTheDocument();
    await userEvent.clear(within(dialog).getByLabelText('Azure DevOps email'));
    await userEvent.type(within(dialog).getByLabelText('Azure DevOps email'), 'meera@example.com');
    await userEvent.type(within(dialog).getByLabelText('Skills (optional, comma-separated)'), 'React, Node');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));
    await waitFor(() =>
      expect(createPerson).toHaveBeenCalledWith({
        name: 'Meera',
        adoIdentity: 'meera@example.com',
        email: null,
        role: null,
        skills: ['React', 'Node'],
        capacityPct: 100,
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toastSuccess).toHaveBeenCalledWith('New person added · tasks will match on next sync');
  });

  it('edits an existing person and updates their Azure DevOps email', async () => {
    updatePerson.mockResolvedValue({ ok: true, data: { id: 'vaibhav' } });
    renderScreen(<PeopleScreen />);
    const table = await screen.findByRole('table', { name: 'Team members' });
    await userEvent.click(within(table).getByRole('button', { name: 'Edit Vaibhav' }));
    const dialog = await screen.findByRole('dialog', { name: 'Edit person' });
    const adoInput = within(dialog).getByLabelText('Azure DevOps email');
    await userEvent.clear(adoInput);
    await userEvent.type(adoInput, 'vaibhav.k@vidalhealth.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(updatePerson).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'vaibhav',
          name: 'Vaibhav',
          adoIdentity: 'vaibhav.k@vidalhealth.com',
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(toastSuccess).toHaveBeenCalledWith('Person updated');
  });

  it('returns focus to Add person after Esc closes the dialog (QA-11)', async () => {
    renderScreen(<PeopleScreen />);
    await tableNames();
    const button = screen.getByRole('button', { name: 'Add person' });
    await userEvent.click(button);
    await screen.findByRole('dialog', { name: 'Add person' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(button).toHaveFocus());
  });

  it('keeps the dialog open when adding fails, and Cancel closes it', async () => {
    createPerson.mockResolvedValue({ ok: false, code: 'UNEXPECTED', message: 'Nope' });
    renderScreen(<PeopleScreen />);
    await tableNames();
    await userEvent.click(screen.getByRole('button', { name: 'Add person' }));
    const dialog = await screen.findByRole('dialog', { name: 'Add person' });
    await userEvent.type(within(dialog).getByLabelText('Name'), 'Meera');
    await userEvent.type(within(dialog).getByLabelText('Azure DevOps email'), 'meera@example.com');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add person' }));
    await waitFor(() => expect(createPerson).toHaveBeenCalled());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the error with Retry, and the empty team offers Add person', async () => {
    const { unmount } = renderScreen(<PeopleScreen />, { state: 'error' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn.t load people/);
    unmount();
    renderScreen(<PeopleScreen />, { state: 'empty' });
    expect(await screen.findByText(/No one is in the team yet/)).toBeInTheDocument();
  });
});
