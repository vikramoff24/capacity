// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildReportsView, managerSummary } from '@/features/reports';
import { teamDataFromInput } from '@/lib/team-data';

import { PersonStackedBars } from '../../../src/features/reports/components/person-stacked-bars';
import { ReportTiles } from '../../../src/features/reports/components/report-tiles';
import { renderScreen } from '../../components/view-harness';
import { nov2026 } from '../../fixtures/nov-2026';

import '../../components/dom-setup';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };
const data = teamDataFromInput(nov2026, TEAM);

describe('Reports grammar & rounding consistency', () => {
  it('uses singular “1 day of leave” and “1 working day” when count is 1', () => {
    const view = buildReportsView(data, { range: { from: '2026-11-01', to: '2026-11-30' } });
    const oneDayLeave = {
      ...view,
      totals: { ...view.totals, working: 1, leave: 1 },
    };
    const text = managerSummary(oneDayLeave, 'November');
    expect(text).toContain('1 working day, 1 day of leave');
    expect(text).not.toContain('1 days of leave');
    expect(text).not.toContain('1 working days');
  });

  it('keeps plural “days of leave” for 0, 1.5 and 2+ days', () => {
    const view = buildReportsView(data, { range: { from: '2026-11-01', to: '2026-11-30' } });
    expect(managerSummary({ ...view, totals: { ...view.totals, leave: 0 } }, 'November')).toContain(
      '0 days of leave',
    );
    expect(managerSummary({ ...view, totals: { ...view.totals, leave: 1.5 } }, 'November')).toContain(
      '1.5 days of leave',
    );
  });

  it('formats fractional assigned days identically across KPI tiles and By person aria/labels', () => {
    const base = buildReportsView(data, { range: { from: '2026-11-01', to: '2026-11-30' } });
    const fractionalView = {
      ...base,
      totals: {
        ...base.totals,
        working: 10,
        leave: 0,
        available: 10,
        load: 6.48,
        free: 3.52,
        overloadDays: 0,
        people: 1,
        utilisation: 0.648,
      },
      people: [
        {
          personId: 'vaibhav',
          name: 'Vaibhav',
          working: 10,
          leave: 0,
          available: 10,
          load: 6.48,
          free: 3.52,
          overloadDays: 0,
          utilisation: 0.648,
        },
      ],
    };
    renderScreen(
      <>
        <ReportTiles view={fractionalView} />
        <PersonStackedBars view={fractionalView} />
      </>,
    );

    const tiles = screen.getByRole('list', { name: 'Report figures' });
    const assignedTile = within(tiles)
      .getAllByRole('listitem')
      .find((li) => li.textContent?.startsWith('Assigned'));
    expect(assignedTile).toHaveTextContent('6.48d');

    const bar = screen.getByRole('img', { name: /^Vaibhav: / });
    expect(bar).toHaveAttribute(
      'aria-label',
      'Vaibhav: 6.48 days assigned, 0 days leave, 3.52 days free, 65% utilised',
    );
    expect(bar).toHaveTextContent('6.48d');
  });
});
