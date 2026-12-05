// @vitest-environment jsdom
/** The Leave screen (canvas "Leave"): strip, register, holidays, Add leave with its impact line, month nav. */
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { buildLeaveView, LazyLeaveScreen as LeaveScreen, leaveImpact } from '@/features/leave';

import { novemberData, renderScreen, serveView } from './view-harness';

import './dom-setup';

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

const november = buildLeaveView(novemberData, '2026-11');

beforeEach(() => {
  actions.createLeave.mockResolvedValue({ ok: true, data: { id: 'new' } });
  actions.createHoliday.mockResolvedValue({ ok: true, data: { id: 'h' } });
  actions.previewLeaveImpact.mockImplementation(async (draft) => ({
    ok: true,
    data: leaveImpact(novemberData, { ...draft, id: 'draft', halfFirst: false, type: 'draft' }),
  }));
  serveView('leave', (url) => buildLeaveView(novemberData, url.searchParams.get('month') ?? '2026-11'));
});

describe('LeaveScreen', () => {
  it('shows the month, who is away, the register and the holidays', async () => {
    renderScreen(<LeaveScreen />);
    expect(
      await screen.findByText('November 2026 · 16 leave days across the team · 2 holidays'),
    ).toBeInTheDocument();
    const strip = await screen.findByRole('table', { name: 'Leave by person and day' });
    const shrey = within(strip).getByRole('row', { name: /^Shrey/ });
    expect(within(shrey).getByText('10 Nov · Annual (approved)')).toBeInTheDocument();
    expect(within(strip).getAllByText('9 Nov · Deepavali').length).toBe(november.people.length);
    const register = screen.getByRole('region', { name: 'Leave register' });
    expect(within(register).getAllByRole('listitem')).toHaveLength(5);
    expect(
      within(await screen.findByRole('region', { name: 'Holidays' })).getByText('Deepavali'),
    ).toBeInTheDocument();
  });

  it('shows what the leave would affect, and saves it', async () => {
    const user = userEvent.setup();
    renderScreen(<LeaveScreen />);
    const form = await screen.findByRole('form', { name: 'Add leave' });
    await user.selectOptions(within(form).getByLabelText('Person'), 'vishok');
    fireEvent.change(within(form).getByLabelText('From'), { target: { value: '2026-11-23' } });
    fireEvent.change(within(form).getByLabelText('To'), { target: { value: '2026-11-24' } });
    expect(
      await within(form).findByText(/^Vishok · 2 working days\. Affects: 87628 \(ends 24 Nov\)/),
    ).toBeInTheDocument();

    await user.click(within(form).getByRole('radio', { name: 'Pending' }));
    expect(await within(form).findByText(/Shown as tentative until approved\.$/)).toBeInTheDocument();

    await user.click(within(form).getByRole('radio', { name: 'Sick' }));
    await user.click(within(form).getByRole('button', { name: 'Save leave' }));
    await waitFor(() => expect(actions.createLeave).toHaveBeenCalled());
    expect(actions.createLeave.mock.calls[0]?.[0]).toMatchObject({
      personId: 'vishok',
      from: '2026-11-23',
      to: '2026-11-24',
      type: 'Sick',
      status: 'pending',
      halfLast: false,
    });
  });

  it('refuses an end before the start', async () => {
    const user = userEvent.setup();
    renderScreen(<LeaveScreen />);
    const form = await screen.findByRole('form', { name: 'Add leave' });
    fireEvent.change(within(form).getByLabelText('From'), { target: { value: '2026-11-24' } });
    fireEvent.change(within(form).getByLabelText('To'), { target: { value: '2026-11-23' } });
    await user.click(within(form).getByRole('button', { name: 'Save leave' }));
    expect(await within(form).findByText('End date must be on or after start date')).toBeInTheDocument();
    expect(actions.createLeave).not.toHaveBeenCalled();
  });

  it('says “no tasks in that window” for a free person', async () => {
    const user = userEvent.setup();
    renderScreen(<LeaveScreen />);
    const form = await screen.findByRole('form', { name: 'Add leave' });
    await user.selectOptions(within(form).getByLabelText('Person'), 'shrey');
    fireEvent.change(within(form).getByLabelText('From'), { target: { value: '2026-11-25' } });
    fireEvent.change(within(form).getByLabelText('To'), { target: { value: '2026-11-25' } });
    expect(
      await within(form).findByText('Shrey · 1 working day. Affects: no tasks in that window.'),
    ).toBeInTheDocument();
  });

  it('moves to the next month', async () => {
    const user = userEvent.setup();
    renderScreen(<LeaveScreen />, '?month=2026-11');
    await screen.findByText(/^November 2026 ·/);
    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(await screen.findByText(/^December 2026 ·/)).toBeInTheDocument();
  });

  it('adds a holiday and checks its name', async () => {
    const user = userEvent.setup();
    renderScreen(<LeaveScreen />);
    await user.click(await screen.findByRole('button', { name: '+ Add holiday' }));
    await user.click(screen.getByRole('button', { name: 'Save holiday' }));
    expect(await screen.findByText('Enter a name')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Holiday name'), 'Guru Nanak Jayanti');
    await user.click(screen.getByRole('button', { name: 'Save holiday' }));
    await waitFor(() => expect(actions.createHoliday).toHaveBeenCalled());
    expect(actions.createHoliday.mock.calls[0]?.[0]).toMatchObject({
      name: 'Guru Nanak Jayanti',
      date: '2026-11-10',
    });
  });

  it('shows “Couldn’t load leave.” with Retry', async () => {
    serveView('leave', 'error');
    renderScreen(<LeaveScreen />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load leave.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows a loading state', () => {
    serveView('leave', 'loading');
    renderScreen(<LeaveScreen />);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});
