// @vitest-environment jsdom
/** Task 16: the Work items screen over the November fixture (component tests until mock-mode e2e runs). */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LazyWorkItemsScreen as WorkItemsScreen } from '@/features/work-items';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from './dom-setup';
import { renderScreen } from './screens-harness';

const actions = vi.hoisted(() => ({
  updateWorkItem: vi.fn(),
  setAllocation: vi.fn(),
  createWorkItem: vi.fn(),
  removeAllocation: vi.fn(),
}));
vi.mock('@/features/work-items/actions/work-item-actions', () => actions);
const syncNow = vi.hoisted(() => vi.fn());
vi.mock('@/features/settings/actions/sync-now-action', () => ({ syncNow }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const ok = { ok: true, data: { id: 'x' } };

const panel = () => screen.getByRole('complementary', { name: 'Task details' });
const openItem = async (title: RegExp) => {
  const table = await screen.findByRole('table', { name: 'Work items' });
  await userEvent.click(within(table).getByRole('button', { name: title }));
};

beforeEach(() => {
  setMediaQuery(DESKTOP_MEDIA_QUERY, true);
  Object.values(actions).forEach((a) => a.mockReset().mockResolvedValue(ok));
  syncNow.mockReset();
  toast.mockReset();
  toast.success.mockReset();
});

describe('WorkItemsScreen', () => {
  it('shows the sync line, the tabs and health chips with counts', async () => {
    renderScreen(<WorkItemsScreen />);
    expect(
      await screen.findByText('Azure DevOps Tasks · synced 2 min ago · checks every 5 min'),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scheduled 11' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Backlog 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overdue 3' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Overloaded 2' })).toBeInTheDocument();
  });

  it('filters by health from the URL and writes ?health=', async () => {
    const onUrlUpdate = vi.fn();
    renderScreen(<WorkItemsScreen />, { searchParams: '?health=overloaded', onUrlUpdate });
    const table = await screen.findByRole('table', { name: 'Work items' });
    expect(within(table).getAllByRole('row')).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'Overdue 3' }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(expect.objectContaining({ queryString: '?health=overdue' }));
    expect(within(table).getAllByRole('row')).toHaveLength(4);
  });

  it('filters scheduled items by Start date and End date in the URL', async () => {
    const onUrlUpdate = vi.fn();
    renderScreen(<WorkItemsScreen />, { searchParams: '?from=2026-11-16&to=2026-11-20', onUrlUpdate });
    const table = await screen.findByRole('table', { name: 'Work items' });
    expect(within(table).getAllByRole('row')).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'All 5' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Clear dates' }));
    expect(within(table).getAllByRole('row')).toHaveLength(12);
  });

  it('the Azure DevOps item 98324 has no nudge, links to Azure DevOps and says where its dates come from', async () => {
    renderScreen(<WorkItemsScreen />, { searchParams: '?item=98324' });
    await screen.findByRole('table', { name: 'Work items' });
    const details = panel();
    expect(within(details).getByText('Azure DevOps · Task 98324')).toBeInTheDocument();
    expect(within(details).queryByRole('button', { name: /working day/ })).not.toBeInTheDocument();
    expect(within(details).getByRole('link', { name: 'Open in Azure DevOps' })).toHaveAttribute(
      'href',
      'https://dev.azure.com/example/Claims/_workitems/edit/98324',
    );
    expect(within(details).getByText('Dates come from Azure DevOps · synced 2 min ago')).toBeInTheDocument();
    expect(await within(details).findByLabelText('Estimate (days)')).toBeInTheDocument();
    expect(within(details).queryByLabelText('Start')).not.toBeInTheDocument();
    expect(within(details).getByText('Dates')).toBeInTheDocument();
    expect(within(details).queryByText('Dates · drag on Timeline or nudge here')).not.toBeInTheDocument();
  });

  it('nudges a manual item one working day later through updateWorkItem', async () => {
    renderScreen(<WorkItemsScreen />);
    await openItem(/Capture and log login source IPs/);
    // QA-18: manual and Excel items say how their dates move.
    expect(within(panel()).getByText('Dates · drag on Timeline or nudge here')).toBeInTheDocument();
    await userEvent.click(within(panel()).getByRole('button', { name: 'Move one working day later' }));
    await waitFor(() =>
      expect(actions.updateWorkItem).toHaveBeenCalledWith({
        id: '97810',
        start: '2026-11-06',
        end: '2026-11-19',
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Dates moved');
    await userEvent.click(within(panel()).getByRole('button', { name: 'Move one working day earlier' }));
    await waitFor(() =>
      expect(actions.updateWorkItem).toHaveBeenLastCalledWith({
        id: '97810',
        start: '2026-11-04',
        end: '2026-11-17',
      }),
    );
  });

  it('saves only the changed details: estimate, notes and an assignee’s share', async () => {
    renderScreen(<WorkItemsScreen />);
    await openItem(/Capture and log login source IPs/);
    const details = panel();
    const estimate = await within(details).findByLabelText('Estimate (days)');
    await userEvent.clear(estimate);
    await userEvent.type(estimate, '4');
    await userEvent.type(within(details).getByLabelText('Notes'), 'Pair with Yasir');
    await userEvent.type(within(details).getByLabelText('Aditiya’s share of the day (%)'), '50');
    await userEvent.click(within(details).getByRole('button', { name: 'Save details' }));
    await waitFor(() =>
      expect(actions.updateWorkItem).toHaveBeenCalledWith({
        id: '97810',
        estimateDays: 4,
        notes: 'Pair with Yasir',
      }),
    );
    await waitFor(() =>
      expect(actions.setAllocation).toHaveBeenCalledWith({
        workItemId: '97810',
        personId: 'aditiya',
        pinnedPct: 50,
      }),
    );
    expect(toast.success).toHaveBeenCalledWith('Details saved');
  });

  it('rejects an end before the start in the details form', async () => {
    renderScreen(<WorkItemsScreen />, { searchParams: '?tab=backlog&item=manual-referral' });
    const details = await screen.findByRole('complementary', { name: 'Task details' });
    expect(within(details).getByText('Manual item')).toBeInTheDocument();
    await userEvent.type(await within(details).findByLabelText('Start'), '2026-11-17');
    await userEvent.type(within(details).getByLabelText('End'), '2026-11-16');
    await userEvent.click(within(details).getByRole('button', { name: 'Save details' }));
    expect(await within(details).findByText('The end must be on or after the start')).toBeInTheDocument();
    expect(actions.updateWorkItem).not.toHaveBeenCalled();
  });

  it('Sync now runs the sync and toasts', async () => {
    syncNow.mockResolvedValue({
      ok: true,
      data: { status: 'ok', created: 0, updated: 1, markedMissing: 0, problems: 0 },
    });
    renderScreen(<WorkItemsScreen />);
    await screen.findByRole('table', { name: 'Work items' });
    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Synced with Azure DevOps'));
    syncNow.mockResolvedValue({
      ok: true,
      data: { status: 'running', created: 0, updated: 0, markedMissing: 0, problems: 0 },
    });
    await userEvent.click(screen.getByRole('button', { name: 'Sync now' }));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith('A sync is already running. Try again in a minute.'),
    );
  });

  it('switches to the Backlog tab', async () => {
    renderScreen(<WorkItemsScreen />);
    await screen.findByRole('table', { name: 'Work items' });
    await userEvent.click(screen.getByRole('button', { name: 'Backlog 3' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: /Overdue/ })).not.toBeInTheDocument());
    expect((await screen.findAllByRole('button', { name: /Referral/ })).length).toBeGreaterThan(0);
  });

  it('opens a sheet on phones and closes it', async () => {
    setMediaQuery(DESKTOP_MEDIA_QUERY, false);
    renderScreen(<WorkItemsScreen />);
    const cards = await screen.findByRole('list', { name: 'Work items' });
    await userEvent.click(within(cards).getByRole('button', { name: /QNDC Codes enhancement/ }));
    const sheet = await screen.findByRole('dialog', { name: 'QNDC Codes enhancement' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Close details' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('shows the error with Retry', async () => {
    renderScreen(<WorkItemsScreen />, { state: 'error' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn.t load work items/);
  });
});
