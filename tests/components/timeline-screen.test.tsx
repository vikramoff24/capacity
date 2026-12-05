// @vitest-environment jsdom
/** Task 16: the Timeline screen over the November fixture (component tests until mock-mode e2e runs). */
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { TimelineScreen } from '@/features/timeline';

import { renderScreen } from './screens-harness';

import './dom-setup';

const ADITIYA_NOVEMBER = '?person=aditiya&month=2026-11';

const dayButton = (name: RegExp) => screen.getByRole('button', { name });

describe('TimelineScreen', () => {
  it('shows Aditiya at 200% on 12 and 13 Nov and the holiday on 9 Nov', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    const grid = await screen.findByRole('list', { name: 'November 2026' });
    expect(within(grid).getAllByRole('button')).toHaveLength(30);
    expect(dayButton(/^12 Nov: 200% booked · over capacity/)).toHaveTextContent('200%');
    expect(dayButton(/^13 Nov: 200%/)).toHaveTextContent('200%');
    const holiday = dayButton(/^9 Nov: Holiday · Deepavali/);
    expect(holiday).toHaveTextContent('Holiday');
    expect(holiday).toHaveAttribute('title', '9 Nov · Deepavali');
    expect(screen.getByRole('button', { name: /Aditiya/, pressed: true })).toBeInTheDocument();
  });

  it('lists Aditiya’s tasks this month as clickable /work links with health and the month figures', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    const panel = await screen.findByRole('complementary', { name: 'Aditiya' });
    const taskLink = within(panel).getByRole('link', { name: /98324/ });
    expect(taskLink).toHaveAttribute('href', '/work?item=98324');
    expect(taskLink).toHaveClass('min-h-11');
    expect(within(panel).getAllByText('Overloaded').length).toBeGreaterThan(0);
    expect(screen.getByText('2 days over')).toBeInTheDocument();
  });

  it('header and panel agree on Aditiya’s November: 11 of 20 days, 55%, 11 free days', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    const month = await screen.findByRole('region', { name: 'November 2026' });
    // Canvas: "{load} days / {available} available"; 11 includes the two double-booked days (12, 13 Nov).
    expect(month).toHaveTextContent(/^\s*11 days \/ 20 available/);
    expect(month).toHaveTextContent('55% utilised');
    const panel = screen.getByRole('complementary', { name: 'Aditiya' });
    expect(panel).toHaveTextContent('Utilisation55%');
    expect(panel).toHaveTextContent('Free days11 days');
  });

  it('switching person writes ?person= and shows their month', async () => {
    const onUrlUpdate = vi.fn();
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER, onUrlUpdate });
    await screen.findByRole('list', { name: 'November 2026' });
    await userEvent.click(screen.getByRole('button', { name: /Shrey/ }));
    expect(onUrlUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ queryString: expect.stringContaining('person=shrey') }),
    );
    expect(await screen.findByRole('complementary', { name: 'Shrey' })).toBeInTheDocument();
    expect(dayButton(/^12 Nov: On leave/)).toHaveTextContent('Leave');
  });

  it('moves to the next month and back with 44×44px month buttons', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    await screen.findByRole('list', { name: 'November 2026' });
    const nextButton = screen.getByRole('button', { name: 'Next month' });
    const prevButton = screen.getByRole('button', { name: 'Previous month' });
    expect(nextButton).toHaveClass('size-11');
    expect(nextButton).not.toHaveClass('app:size-9');
    expect(prevButton).toHaveClass('size-11');
    expect(prevButton).not.toHaveClass('app:size-9');
    await userEvent.click(nextButton);
    expect(await screen.findByRole('list', { name: 'December 2026' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(await screen.findByRole('list', { name: 'November 2026' })).toBeInTheDocument();
  });

  it('picking a day shows what is on it in the panel, and Close day hides it', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    await screen.findByRole('list', { name: 'November 2026' });
    const panel = () => screen.getByRole('complementary', { name: 'Aditiya' });
    await userEvent.click(dayButton(/^12 Nov/));
    const picked = within(panel()).getByRole('region', { name: '12 Nov' });
    expect(within(picked).getByText('200% booked · over capacity')).toBeInTheDocument();
    expect(within(picked).getAllByRole('listitem')).toHaveLength(2);
    await userEvent.click(within(panel()).getByRole('button', { name: 'Close day' }));
    expect(within(panel()).queryByRole('region', { name: '12 Nov' })).not.toBeInTheDocument();
    await userEvent.click(dayButton(/^28 Nov/));
    expect(
      within(within(panel()).getByRole('region', { name: '28 Nov' })).getByText(
        'Nothing assigned on this day.',
      ),
    ).toBeInTheDocument();
  });

  it('on phones shows today under the grid until a day is picked, and the summary line (QA-17)', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    const month = await screen.findByRole('region', { name: 'November 2026' });
    expect(month).toHaveTextContent('55% utilised · Nov');
    expect(month).toHaveTextContent('0 days leave · 2 days over');
    const today = within(month).getByRole('region', { name: '10 Nov' });
    expect(today).toHaveTextContent('100% booked');
    expect(within(today).queryByRole('button', { name: 'Close day' })).not.toBeInTheDocument();
    await userEvent.click(dayButton(/^12 Nov/));
    const picked = within(month).getByRole('region', { name: '12 Nov' });
    await userEvent.click(within(picked).getByRole('button', { name: 'Close day' }));
    expect(within(month).getByRole('region', { name: '10 Nov' })).toBeInTheDocument();
  });

  it('outlines today (QA-13)', async () => {
    renderScreen(<TimelineScreen />, { searchParams: ADITIYA_NOVEMBER });
    await screen.findByRole('list', { name: 'November 2026' });
    const today = dayButton(/^10 Nov/);
    expect(today).toHaveClass('outline-solid');
    expect(today).not.toHaveClass('outline-none');
  });

  it('shows the error with Retry, and the empty team', async () => {
    const { unmount } = renderScreen(<TimelineScreen />, { state: 'error' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/Couldn.t load the timeline/);
    unmount();
    renderScreen(<TimelineScreen />, { state: 'empty' });
    expect(await screen.findByRole('link', { name: 'Add people' })).toHaveAttribute('href', '/people');
  });
});
