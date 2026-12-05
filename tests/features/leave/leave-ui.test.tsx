// @vitest-environment jsdom
/** Targeted component & hook tests for Leave & Holidays QA fixes (#7, #25a, #26). */
import type { ReactNode } from 'react';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { buildLeaveView, LazyLeaveScreen as LeaveScreen, LEAVE_COPY, leaveImpact } from '@/features/leave';
import { DESKTOP_MEDIA_QUERY } from '@/lib/constants';
import { teamDataFromInput } from '@/lib/team-data';

import { useLeaveImpact } from '../../../src/features/leave/hooks/use-leave-impact';
import { setMediaQuery } from '../../components/dom-setup';
import { novemberData, renderScreen, serveView } from '../../components/view-harness';
import { nov2026 } from '../../fixtures/nov-2026';

const actions = vi.hoisted(() => ({
  createLeave: vi.fn(),
  updateLeave: vi.fn(),
  updateLeaveStatus: vi.fn(),
  deleteLeave: vi.fn(),
  createHoliday: vi.fn(),
  updateHoliday: vi.fn(),
  deleteHoliday: vi.fn(),
  previewLeaveImpact: vi.fn(),
}));
vi.mock('@/features/leave/actions/leave-actions', () => actions);
const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock('sonner', () => ({ toast: { success: toastSuccess, error: vi.fn() } }));

beforeEach(() => {
  setMediaQuery(DESKTOP_MEDIA_QUERY, true);
  actions.createLeave.mockReset().mockResolvedValue({ ok: true, data: { id: 'new' } });
  actions.updateLeave.mockReset().mockResolvedValue({ ok: true, data: { id: 'u1' } });
  actions.updateLeaveStatus.mockReset().mockResolvedValue({ ok: true, data: { id: 's1' } });
  actions.deleteLeave.mockReset().mockResolvedValue({ ok: true, data: { id: 'd1' } });
  actions.createHoliday.mockReset().mockResolvedValue({ ok: true, data: { id: 'h1' } });
  actions.updateHoliday.mockReset().mockResolvedValue({ ok: true, data: { id: 'h2' } });
  actions.deleteHoliday.mockReset().mockResolvedValue({ ok: true, data: { id: 'h3' } });
  actions.previewLeaveImpact.mockReset().mockImplementation(async (draft) => ({
    ok: true,
    data: leaveImpact(novemberData, { ...draft, id: 'draft', halfFirst: false, type: 'draft' }),
  }));
  toastSuccess.mockReset();
  serveView('leave', (url) => buildLeaveView(novemberData, url.searchParams.get('month') ?? '2026-11'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('LEAVE_COPY singular/plural', () => {
  it('uses singular "1 leave day" for 1 and plural "leave days" otherwise', () => {
    expect(LEAVE_COPY.subtitle('November 2026', '1', 1)).toBe(
      'November 2026 · 1 leave day across the team · 1 holiday',
    );
    expect(LEAVE_COPY.subtitle('November 2026', '0', 0)).toBe(
      'November 2026 · 0 leave days across the team · 0 holidays',
    );
    expect(LEAVE_COPY.subtitle('November 2026', '1.5', 2)).toBe(
      'November 2026 · 1.5 leave days across the team · 2 holidays',
    );
  });
});

describe('LeaveRegister & HolidaysCard management controls', () => {
  it('approves and rejects pending leaves, edits a leave, and deletes a leave', async () => {
    const withPending = teamDataFromInput(
      {
        ...nov2026,
        leaves: nov2026.leaves.map((l, i) => (i === 0 ? { ...l, status: 'pending' as const } : l)),
      },
      { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' },
    );
    serveView('leave', () => buildLeaveView(withPending, '2026-11'));
    renderScreen(<LeaveScreen />);

    const register = await screen.findByRole('region', { name: 'Leave register' });
    const approveBtn = within(register).getByRole('button', { name: /Approve Shrey/i });
    expect(approveBtn.className).toContain('min-h-11');
    await userEvent.click(approveBtn);
    await waitFor(() =>
      expect(actions.updateLeaveStatus).toHaveBeenCalledWith({ id: 'l-shrey-annual', status: 'approved' }),
    );

    await userEvent.click(within(register).getByRole('button', { name: /Reject Shrey/i }));
    await waitFor(() =>
      expect(actions.updateLeaveStatus).toHaveBeenCalledWith({ id: 'l-shrey-annual', status: 'rejected' }),
    );

    const editBtn = within(register).getByRole('button', { name: /Edit Shrey/i });
    expect(editBtn.className).toContain('size-11');
    await userEvent.click(editBtn);
    await userEvent.click(within(register).getByRole('radio', { name: 'Sick' }));
    await userEvent.click(within(register).getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(actions.updateLeave).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'l-shrey-annual', type: 'Sick' }),
      ),
    );

    const deleteBtn = within(register).getByRole('button', { name: /Delete Shrey/i });
    expect(deleteBtn.className).toContain('size-11');
    await userEvent.click(deleteBtn);
    await waitFor(() => expect(actions.deleteLeave).toHaveBeenCalledWith({ id: 'l-shrey-annual' }));
  });

  it('edits and deletes holidays in HolidaysCard', async () => {
    renderScreen(<LeaveScreen />);
    const card = await screen.findByRole('region', { name: 'Holidays' });
    const editBtn = within(card).getByRole('button', { name: 'Edit Deepavali' });
    expect(editBtn.className).toContain('size-11');
    await userEvent.click(editBtn);

    const nameInput = within(card).getByLabelText('Holiday name');
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Diwali');
    await userEvent.click(within(card).getByRole('button', { name: 'Save holiday' }));
    await waitFor(() =>
      expect(actions.updateHoliday).toHaveBeenCalledWith({
        originalDate: '2026-11-09',
        date: '2026-11-09',
        name: 'Diwali',
        half: false,
      }),
    );

    const deleteBtn = within(card).getByRole('button', { name: 'Delete Deepavali' });
    expect(deleteBtn.className).toContain('size-11');
    await userEvent.click(deleteBtn);
    await waitFor(() => expect(actions.deleteHoliday).toHaveBeenCalledWith({ date: '2026-11-09' }));
  });
});

describe('AddLeaveForm UX, debounced impact & empty team', () => {
  it('resets the Add leave form back to defaults after saving', async () => {
    renderScreen(<LeaveScreen />);
    const form = await screen.findByRole('form', { name: 'Add leave' });
    await userEvent.selectOptions(within(form).getByLabelText('Person'), 'vishok');
    await userEvent.click(within(form).getByRole('radio', { name: 'Sick' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save leave' }));

    await waitFor(() => expect(actions.createLeave).toHaveBeenCalled());
    await waitFor(() => expect(within(form).getByRole('radio', { name: 'Annual' })).toBeChecked());
    expect(within(form).getByLabelText('Person')).toHaveValue('vaibhav');
  });

  it('shows clean empty-team state when 0 people exist and hides mobile SheetDescription visually', async () => {
    const emptyTeam = teamDataFromInput(
      { ...nov2026, people: [], leaves: [], workItems: [], allocations: [] },
      { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' },
    );
    serveView('leave', () => buildLeaveView(emptyTeam, '2026-11'));
    const { unmount: unmountEmpty } = renderScreen(<LeaveScreen />);
    expect(await screen.findByText('No one on this team yet.')).toBeInTheDocument();
    expect(screen.queryByRole('form', { name: 'Add leave' })).not.toBeInTheDocument();
    unmountEmpty();

    setMediaQuery(DESKTOP_MEDIA_QUERY, false);
    serveView('leave', () => buildLeaveView(novemberData, '2026-11'));
    const { unmount } = renderScreen(<LeaveScreen />);
    await userEvent.click(await screen.findByRole('button', { name: '+ Add leave' }));
    const sheet = await screen.findByRole('dialog');
    const desc = sheet.querySelector('[data-slot="sheet-description"]');
    expect(desc).toHaveClass('sr-only');
    expect(desc?.textContent).not.toBe('Add leave');
    unmount();
  });

  it('debounces useLeaveImpact by 300ms and skips invalid dates or empty personId', async () => {
    vi.useFakeTimers();
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { rerender } = renderHook(
      ({ draft }) => useLeaveImpact(draft),
      {
        wrapper,
        initialProps: {
          draft: { personId: '', from: '2026-11-23', to: '2026-11-24', halfLast: false, status: 'approved' as const },
        },
      },
    );

    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(actions.previewLeaveImpact).not.toHaveBeenCalled();

    rerender({
      draft: { personId: 'yasir', from: '2026-11-24', to: '2026-11-23', halfLast: false, status: 'approved' as const },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(actions.previewLeaveImpact).not.toHaveBeenCalled();

    rerender({
      draft: { personId: 'yasir', from: '2026-11-23', to: '2026-11-23', halfLast: false, status: 'approved' as const },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(150);
    });
    rerender({
      draft: { personId: 'yasir', from: '2026-11-23', to: '2026-11-24', halfLast: false, status: 'approved' as const },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(299);
    });
    expect(actions.previewLeaveImpact).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(actions.previewLeaveImpact).toHaveBeenCalledTimes(1);
    expect(actions.previewLeaveImpact).toHaveBeenCalledWith({
      personId: 'yasir',
      from: '2026-11-23',
      to: '2026-11-24',
      halfLast: false,
      status: 'approved',
    });
    void fireEvent;
  });
});
