// @vitest-environment jsdom
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { buildTimelineView } from '@/features/timeline';
import { teamDataFromInput } from '@/lib/team-data';

import { PersonPanel } from '../../../src/features/timeline/components/person-panel';
import { renderScreen } from '../../components/view-harness';
import { nov2026 } from '../../fixtures/nov-2026';

import '../../components/dom-setup';

const TEAM = { id: 'team-1', name: 'Frontend', timezone: 'Asia/Kolkata' };

describe('Timeline PersonPanel links & subtitle cleanup', () => {
  it('omits leading middot when role is empty/null and skills are empty', () => {
    const view = buildTimelineView(teamDataFromInput(nov2026, TEAM), {
      personId: 'aditiya',
      month: '2026-11',
    });
    const blankRoleView = {
      ...view,
      person: view.person ? { ...view.person, role: '', skills: [] } : null,
    };
    renderScreen(<PersonPanel view={blankRoleView} pickedDay={null} onCloseDay={() => {}} />);

    const panel = screen.getByRole('complementary', { name: 'Aditiya' });
    expect(within(panel).getByText('Frontend')).toBeInTheDocument();
    expect(within(panel).queryByText(/^\s*·/)).not.toBeInTheDocument();
  });

  it('falls back to skills when role is blank whitespace', () => {
    const view = buildTimelineView(teamDataFromInput(nov2026, TEAM), {
      personId: 'aditiya',
      month: '2026-11',
    });
    const whitespaceRoleView = {
      ...view,
      person: view.person ? { ...view.person, role: '   ', skills: ['React', 'TypeScript'] } : null,
    };
    renderScreen(<PersonPanel view={whitespaceRoleView} pickedDay={null} onCloseDay={() => {}} />);

    const panel = screen.getByRole('complementary', { name: 'Aditiya' });
    expect(within(panel).getByText('React, TypeScript · Frontend')).toBeInTheDocument();
  });

  it('links tasks without externalId using workItemId', () => {
    const view = buildTimelineView(teamDataFromInput(nov2026, TEAM), {
      personId: 'aditiya',
      month: '2026-11',
    });
    const customTaskView = {
      ...view,
      tasks: [
        {
          workItemId: 'uuid-manual-1',
          externalId: null,
          title: 'Manual planning task',
          start: '2026-11-10',
          end: '2026-11-12',
          health: 'on_track' as const,
          reasons: [],
        },
      ],
    };
    renderScreen(<PersonPanel view={customTaskView} pickedDay="2026-11-10" onCloseDay={() => {}} />);

    const panel = screen.getByRole('complementary', { name: 'Aditiya' });
    const links = within(panel).getAllByRole('link', { name: /Manual planning task/ });
    expect(links).toHaveLength(2);
    for (const link of links) {
      expect(link).toHaveAttribute('href', '/work?item=uuid-manual-1');
    }
    expect(within(panel).getByRole('button', { name: 'Close day' })).toHaveClass('size-11');
  });
});
