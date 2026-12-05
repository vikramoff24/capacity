// @vitest-environment jsdom
/** Targeted component tests for Work items QA fixes (#5, #10, #11a, #22, #23, #24, #29, #30). */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  buildWorkItemsView,
  LazyWorkItemsScreen as WorkItemsScreen,
  WORK_ITEMS_COPY,
  type WorkItemRow,
} from '@/features/work-items';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';
import { teamDataFromInput } from '@/lib/team-data';

import { setMediaQuery } from '../../components/dom-setup';
import { novemberData, renderScreen } from '../../components/screens-harness';
import { nov2026 } from '../../fixtures/nov-2026';

const actions = vi.hoisted(() => ({
  createWorkItem: vi.fn(),
  updateWorkItem: vi.fn(),
  setAllocation: vi.fn(),
  removeAllocation: vi.fn(),
  saveWorkItemDetails: vi.fn(),
}));
vi.mock('@/features/work-items/actions/work-item-actions', () => actions);
const syncNow = vi.hoisted(() => vi.fn());
vi.mock('@/features/settings/actions/sync-now-action', () => ({ syncNow }));
const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const ok = { ok: true, data: { id: 'new-item' } };
const panel = () => screen.getByRole('complementary', { name: 'Task details' });

beforeEach(() => {
  setMediaQuery(DESKTOP_MEDIA_QUERY, true);
  Object.values(actions).forEach((fn) => fn.mockReset().mockResolvedValue(ok));
  syncNow.mockReset();
  toast.mockReset();
  toast.success.mockReset();
  toast.error.mockReset();
});

describe('WorkItemsScreen QA fixes', () => {
  it('saves item details and share (%) atomically in one saveWorkItemDetails call without resetting share', async () => {
    renderScreen(<WorkItemsScreen />);
    const table = await screen.findByRole('table', { name: 'Work items' });
    await userEvent.click(within(table).getByRole('button', { name: /Capture and log login source IPs/ }));
    const details = panel();
    const share = await within(details).findByLabelText('Aditiya’s share of the day (%)');
    await userEvent.type(share, '50');
    await userEvent.type(within(details).getByLabelText('Notes'), 'Atomic');
    await userEvent.click(within(details).getByRole('button', { name: 'Save details' }));

    await waitFor(() =>
      expect(actions.saveWorkItemDetails).toHaveBeenCalledWith({
        id: '97810',
        notes: 'Atomic',
        allocations: [{ personId: 'aditiya', pinnedPct: 50 }],
      }),
    );
    expect(actions.updateWorkItem).not.toHaveBeenCalled();
    expect(actions.setAllocation).not.toHaveBeenCalled();
    expect(toast.success).toHaveBeenCalledWith('Details saved');
  });

  it('adds a manual work item with optional assignee via Add work item modal', async () => {
    renderScreen(<WorkItemsScreen />);
    await screen.findByRole('table', { name: 'Work items' });
    const addBtn = screen.getByRole('button', { name: 'Add work item' });
    expect(addBtn.className).toContain('min-h-11');
    await userEvent.click(addBtn);

    const dialog = await screen.findByRole('dialog', { name: 'Add work item' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create work item' }));
    expect(await within(dialog).findByText('Enter a title')).toBeInTheDocument();

    await userEvent.type(within(dialog).getByLabelText('Title'), 'Manual API spike');
    await userEvent.selectOptions(within(dialog).getByLabelText('Assignee'), 'yasir');
    await userEvent.type(within(dialog).getByLabelText('Start'), '2026-11-18');
    await userEvent.type(within(dialog).getByLabelText('End'), '2026-11-19');
    await userEvent.type(within(dialog).getByLabelText('Estimate (days)'), '1.5');
    await userEvent.type(within(dialog).getByLabelText('Share (%)'), '50');
    await userEvent.type(within(dialog).getByLabelText('Notes'), 'Pair on endpoint');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create work item' }));

    await waitFor(() =>
      expect(actions.createWorkItem).toHaveBeenCalledWith({
        title: 'Manual API spike',
        start: '2026-11-18',
        end: '2026-11-19',
        estimateDays: 1.5,
        notes: 'Pair on endpoint',
      }),
    );
    await waitFor(() =>
      expect(actions.setAllocation).toHaveBeenCalledWith({
        workItemId: 'new-item',
        personId: 'yasir',
        pinnedPct: 50,
      }),
    );
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('disables Sync now when Azure DevOps is not connected', async () => {
    renderScreen(<WorkItemsScreen />, {
      handlers: [
        http.get('*/api/v1/work-items', ({ request }) => {
          const tab = new URL(request.url).searchParams.get('tab') === 'backlog' ? 'backlog' : 'scheduled';
          return HttpResponse.json(
            buildWorkItemsView(novemberData, tab, { syncedMinutesAgo: null, isConnected: false }),
          );
        }),
      ],
    });
    await screen.findByRole('table', { name: 'Work items' });
    const syncBtn = screen.getByRole('button', { name: 'Sync now' });
    expect(syncBtn).toBeDisabled();
    expect(syncNow).not.toHaveBeenCalled();
  });

  it('uses accurate non-drag copy and clarifies overdue unpinned effort in the panel', async () => {
    expect(WORK_ITEMS_COPY.panel.datesMovable).not.toMatch(/drag/i);
    const dataWithEstimate = teamDataFromInput(
      {
        ...nov2026,
        workItems: nov2026.workItems.map((w) => (w.id === '80021' ? { ...w, estimateDays: 2 } : w)),
      },
      { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' },
    );
    const first = renderScreen(<WorkItemsScreen />, {
      searchParams: '?item=80021',
      handlers: [
        http.get('*/api/v1/work-items', () =>
          HttpResponse.json(buildWorkItemsView(dataWithEstimate, 'scheduled', { isConnected: true })),
        ),
      ],
    });
    await screen.findByRole('table', { name: 'Work items' });
    const details = panel();
    expect(within(details).getByText(WORK_ITEMS_COPY.panel.datesMovable)).toBeInTheDocument();
    expect(within(details).getByText(/100%.*day.*share %.*dates move forward/i)).toBeInTheDocument();
    first.unmount();

    // Pinned overdue item does not show the unpinned assumption note.
    const pinnedView = buildWorkItemsView(dataWithEstimate, 'scheduled');
    const patched: WorkItemRow[] = pinnedView.items.map((item) =>
      item.id === '80021'
        ? {
            ...item,
            assignees: item.assignees.map((a) => ({ ...a, pinnedPct: 50 })),
          }
        : item,
    );
    const { unmount } = renderScreen(<WorkItemsScreen />, {
      searchParams: '?item=80021',
      handlers: [http.get('*/api/v1/work-items', () => HttpResponse.json({ ...pinnedView, items: patched }))],
    });
    await screen.findByRole('table', { name: 'Work items' });
    expect(within(panel()).queryByText(/Past dates assume 100%/i)).not.toBeInTheDocument();
    unmount();
  });

  it('avoids flashing stale Scheduled rows while Backlog tab is loading', async () => {
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    renderScreen(<WorkItemsScreen />, {
      handlers: [
        http.get('*/api/v1/work-items', async ({ request }) => {
          const tab = new URL(request.url).searchParams.get('tab') === 'backlog' ? 'backlog' : 'scheduled';
          if (tab === 'backlog') {
            await gate;
            await delay(10);
          }
          return HttpResponse.json(buildWorkItemsView(novemberData, tab, { syncedMinutesAgo: 2 }));
        }),
      ],
    });
    const table = await screen.findByRole('table', { name: 'Work items' });
    expect(within(table).getByRole('button', { name: /Capture and log login source IPs/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Backlog 3' }));
    expect(screen.queryByRole('table', { name: 'Work items' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Capture and log login source IPs/ })).not.toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();

    release?.();
    const backlogTable = await screen.findByRole('table', { name: 'Work items' });
    expect(within(backlogTable).getByRole('button', { name: /Referral/ })).toBeInTheDocument();
  });

  it('stacks the table and panel below 1100px for tablet widths and uses >=44px controls', async () => {
    renderScreen(<WorkItemsScreen />);
    const table = await screen.findByRole('table', { name: 'Work items' });
    const split = table.parentElement?.parentElement;
    expect(split?.className).toContain('flex-col');
    expect(split?.className).toContain('min-[1100px]:flex-row');
    expect(screen.getByRole('button', { name: 'Sync now' }).className).toContain('min-h-11');
    expect(screen.getByLabelText('Start date').className).toContain('min-h-11');
  });
});
