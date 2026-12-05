// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { attentionRows, buildOverviewView, Greeting, KpiStrip, WeekStrip } from '@/features/overview';
import { teamDataFromInput } from '@/lib/team-data';

import { overviewServer } from '../../components/overview-harness';
import { nov2026 } from '../../fixtures/nov-2026';

import '../../components/dom-setup';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };

function renderWithView(view: ReturnType<typeof buildOverviewView>, ui: React.ReactElement) {
  overviewServer.use(http.get('*/api/v1/overview', () => HttpResponse.json(view)));
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('overview QA fixes', () => {
  it('shows “No leave, holidays, or overloads this week.” when assigned load > 0 and no special chips exist', async () => {
    const view = buildOverviewView(
      teamDataFromInput(
        {
          ...nov2026,
          today: '2026-11-24',
          leaves: [],
          calendar: { ...nov2026.calendar, holidays: [] },
          allocations: [
            { id: 'a1', personId: 'yasir', workItemId: '98324', pinnedPct: 50, start: null, end: null },
          ],
          workItems: [
            {
              id: '98324',
              title: 'Sprint Task',
              start: '2026-11-23',
              end: '2026-11-27',
              stateCategory: 'in_progress',
              remainingDays: 2,
              estimateDays: 2,
            },
          ],
        },
        TEAM,
      ),
    );
    renderWithView(view, <WeekStrip />);
    expect(await screen.findByText('No leave, holidays, or overloads this week.')).toBeInTheDocument();
    expect(screen.queryByText('Nothing planned this week.')).not.toBeInTheDocument();
  });

  it('shows “Nothing planned this week.” when load === 0 and no special chips exist', async () => {
    const view = buildOverviewView(
      teamDataFromInput(
        {
          ...nov2026,
          today: '2026-11-24',
          leaves: [],
          calendar: { ...nov2026.calendar, holidays: [] },
          allocations: [],
          workItems: [],
        },
        TEAM,
      ),
    );
    renderWithView(view, <WeekStrip />);
    expect(await screen.findByText('Nothing planned this week.')).toBeInTheDocument();
  });

  it('formats weekend subtitle cleanly instead of “2 working, 0 on leave”', async () => {
    const view = buildOverviewView(
      teamDataFromInput(
        {
          ...nov2026,
          today: '2026-12-05',
          people: nov2026.people.slice(0, 2),
          leaves: [],
          workItems: [],
          allocations: [],
        },
        TEAM,
      ),
    );
    renderWithView(view, <Greeting name="Vikram" />);
    expect(await screen.findByText('Sat 5 Dec · Weekend · 2 in team')).toBeInTheDocument();
  });

  it('formats holiday subtitle cleanly when today is a public holiday', async () => {
    const view = buildOverviewView(
      teamDataFromInput(
        {
          ...nov2026,
          today: '2026-11-09',
        },
        TEAM,
      ),
    );
    renderWithView(view, <Greeting name="Vikram" />);
    expect(await screen.findByText('Mon 9 Nov · Deepavali · 6 in team')).toBeInTheDocument();
  });

  it('keeps “Overloaded this week” scoped to currentWeek while Need attention counts upcoming overloads', async () => {
    const view = buildOverviewView(
      teamDataFromInput(
        {
          ...nov2026,
          today: '2026-12-05',
          people: [
            { id: 'shrey', name: 'Shrey', capacityPct: 100, active: true },
            { id: 'yasir', name: 'Yasir', capacityPct: 100, active: true },
          ],
          leaves: [],
          workItems: [
            {
              id: 'w1',
              title: 'Task 1',
              start: '2026-12-07',
              end: '2026-12-08',
              stateCategory: 'in_progress',
              remainingDays: 2,
              estimateDays: 2,
            },
            {
              id: 'w2',
              title: 'Task 2',
              start: '2026-12-07',
              end: '2026-12-08',
              stateCategory: 'in_progress',
              remainingDays: 2,
              estimateDays: 2,
            },
          ],
          allocations: [
            { id: 'a1', personId: 'shrey', workItemId: 'w1', pinnedPct: 100, start: null, end: null },
            { id: 'a2', personId: 'shrey', workItemId: 'w2', pinnedPct: 100, start: null, end: null },
          ],
        },
        TEAM,
      ),
    );
    renderWithView(view, <KpiStrip />);
    const kpis = await screen.findByRole('list', { name: 'Key figures' });
    const items = within(kpis)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(items).toContain('0Overloaded this week');
    expect(items).toContain('1Need attention');
  });

  it('builds /work?item=<handle> hrefs for item rows and /timeline?person=... for overloaded rows', () => {
    const view = buildOverviewView(teamDataFromInput(nov2026, TEAM));
    const rows = attentionRows(view);
    const overdue = rows.find((r) => r.kind === 'overdue');
    const atRisk = rows.find((r) => r.kind === 'at_risk');
    const overloaded = rows.find((r) => r.kind === 'overloaded');

    expect(overdue?.href).toBe('/work?item=80021');
    expect(atRisk?.href).toMatch(/^\/work\?item=/);
    expect(overloaded?.href).toBe('/timeline?person=aditiya&month=2026-11&day=2026-11-12');
  });
});
