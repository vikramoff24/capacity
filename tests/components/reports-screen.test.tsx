// @vitest-environment jsdom
/** The Reports screen (canvas "Reports"): periods in the URL, tiles, bars, manager summary, export links. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { buildReportsView, LazyReportsScreen as ReportsScreen, managerSummary } from '@/features/reports';

import { novemberData, renderScreen, serveView } from './view-harness';

import './dom-setup';

const TODAY = '2026-11-10';

const serveReports = () =>
  serveView('reports', (url) =>
    buildReportsView(novemberData, {
      range: { from: url.searchParams.get('from') ?? '', to: url.searchParams.get('to') ?? '' },
    }),
  );

const tile = (name: string) =>
  within(screen.getByRole('list', { name: 'Report figures' }))
    .getAllByRole('listitem')
    .find((li) => li.textContent?.startsWith(name));

describe('ReportsScreen', () => {
  it('shows November by default: 61% utilisation, the tiles, bars and the summary', async () => {
    serveReports();
    renderScreen(<ReportsScreen today={TODAY} />);
    await screen.findByRole('list', { name: 'Report figures' });
    expect(
      screen.getByText('November 2026 · 1–30 Nov · past days from nightly snapshots'),
    ).toBeInTheDocument();
    expect(tile('Utilisation')).toHaveTextContent('61%');
    expect(tile('Capacity')).toHaveTextContent('120d');
    expect(tile('Leave')).toHaveTextContent('16d');
    expect(tile('Overload days')).toHaveTextContent('2Aditiya, 12–13 Nov');
    expect(screen.getByRole('img', { name: /^Aditiya: / })).toBeInTheDocument();
    const summary = await screen.findByRole('region', { name: 'Summary for your manager' });
    expect(summary).toHaveTextContent('November: 6 developers, 120 working days, 16 days of leave (13%).');
    expect(summary).toHaveTextContent('Aditiya overbooked on 12–13 Nov');
    // QA T17-4: two names join with "and", no comma before it.
    expect(summary).toHaveTextContent(/Spare capacity: \w+ \([\d.]+d free\) and \w+ \([\d.]+d free\)\./);
    expect(summary).not.toHaveTextContent(/, and /);
  });

  it('shows Aditiya’s overloaded days as the orange “Over 100%” segment (QA T17-4)', async () => {
    serveReports();
    renderScreen(<ReportsScreen today={TODAY} />);
    const bar = await screen.findByRole('img', { name: /^Aditiya: / });
    const over = bar.querySelector('.bg-over');
    expect(over?.getAttribute('style')).not.toMatch(/--w: 0%/);
    const yasir = screen.getByRole('img', { name: /^Yasir: / }).querySelector('.bg-over');
    expect(yasir?.getAttribute('style')).toMatch(/--w: 0%/);
  });

  it('switches to this week (94%) and keeps it in the URL', async () => {
    const user = userEvent.setup();
    serveReports();
    renderScreen(<ReportsScreen today={TODAY} />);
    await screen.findByRole('list', { name: 'Report figures' });
    await user.click(screen.getByRole('radio', { name: 'This week' }));
    await waitFor(() => expect(tile('Utilisation')).toHaveTextContent('94%'));
    expect(screen.getByText('This week · 9–15 Nov 2026 · live')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Download the report as Excel' })).toHaveAttribute(
      'href',
      '/api/v1/reports/export?from=2026-11-09&to=2026-11-15&format=xlsx',
    );
  });

  it('opens a custom range from the URL and checks its order', async () => {
    const user = userEvent.setup();
    serveReports();
    renderScreen(<ReportsScreen today={TODAY} />, '?period=custom&from=2026-11-02&to=2026-11-06');
    await screen.findByRole('list', { name: 'Report figures' });
    expect(screen.getByText('2–6 Nov · past days from nightly snapshots')).toBeInTheDocument();
    await user.clear(await screen.findByLabelText('To'));
    await user.type(screen.getByLabelText('To'), '2026-11-01');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(await screen.findByText('End date must be on or after start date')).toBeInTheDocument();
  });

  it('copies the summary and prints for PDF', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    serveReports();
    renderScreen(<ReportsScreen today={TODAY} />);
    await user.click(await screen.findByRole('button', { name: 'Copy' }));
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('Utilisation 61% of available time.'));
    await user.click(screen.getByRole('button', { name: 'Download the report as PDF' }));
    expect(print).toHaveBeenCalled();
  });

  it('shows “Couldn’t load the report.” with Retry', async () => {
    serveView('reports', 'error');
    renderScreen(<ReportsScreen today={TODAY} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load the report.');
  });
});

describe('managerSummary', () => {
  it('says “none right now” without risks and leaves out spare capacity when nobody is free', () => {
    const view = buildReportsView(novemberData, { range: { from: '2026-11-01', to: '2026-11-30' } });
    const calm = {
      ...view,
      insights: { overdue: 0, atRisk: 1, atRiskFromLeave: 0, overloads: [] },
      people: view.people.map((p) => ({ ...p, free: 0 })),
    };
    const text = managerSummary(calm, 'November');
    expect(text).toContain('Risks: 1 at risk.');
    expect(text).not.toContain('Spare capacity');
    const none = managerSummary({ ...calm, insights: { ...calm.insights, atRisk: 0 } }, 'November');
    expect(none).toContain('Risks: none right now.');
  });
});
