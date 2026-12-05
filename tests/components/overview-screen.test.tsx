// @vitest-environment jsdom
/** The whole Overview screen: one loading state, one error with Retry, the empty team, then every panel. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { OverviewScreen } from '@/features/overview';

import { novemberView, overviewServer, renderOverview } from './overview-harness';

import './dom-setup';

describe('OverviewScreen', () => {
  it('renders the greeting, the KPIs and every panel', async () => {
    renderOverview(<OverviewScreen userName="Vikram" />);
    const kpis = await screen.findByRole('list', { name: 'Key figures' });
    expect(within(kpis).getAllByRole('listitem')[3]).toHaveTextContent('6Need attention');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/, Vikram$/);
    for (const name of [
      'Free next 2 weeks',
      'Team load',
      'Capacity this week',
      'Needs attention',
      'Away this week',
      '9–15 Nov',
    ]) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
  });

  it('shows one loading state while the view loads', () => {
    renderOverview(<OverviewScreen userName="Vikram" />, 'loading');
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('shows “Couldn’t load the overview.” once, and Retry loads it', async () => {
    const user = userEvent.setup();
    renderOverview(<OverviewScreen userName="Vikram" />, 'error');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Couldn’t load the overview.');
    expect(screen.getAllByRole('button', { name: 'Retry' })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();

    overviewServer.use(http.get('*/api/v1/overview', () => HttpResponse.json(novemberView)));
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    expect(await screen.findByRole('region', { name: 'Team load' })).toBeInTheDocument();
  });

  it('asks to add people when the team is empty', async () => {
    renderOverview(<OverviewScreen userName={null} />, 'empty');
    expect(
      await screen.findByText('No one is on this team yet. Add people to see their capacity.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add people' })).toHaveAttribute('href', '/people');
  });

  it('navigates between weeks with ‹ › and updates the week strip, capacity ring and away card', async () => {
    const user = userEvent.setup();
    renderOverview(<OverviewScreen userName="Vikram" />);
    await screen.findByRole('region', { name: '9–15 Nov' });

    await user.click(screen.getByRole('button', { name: '16 Nov (next week)' }));
    expect(await screen.findByRole('region', { name: '16–22 Nov' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Capacity · 16–22 Nov' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Capacity this week' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Away this week' })).toHaveTextContent('Shrey');

    await user.click(screen.getByRole('button', { name: '9 Nov (previous week)' }));
    expect(await screen.findByRole('region', { name: '9–15 Nov' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Capacity this week' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '2 Nov (previous week)' }));
    expect(await screen.findByRole('region', { name: '2–8 Nov' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Away this week' })).toHaveTextContent('Vaibhav');
  });
});
