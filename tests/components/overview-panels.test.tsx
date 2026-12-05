// @vitest-environment jsdom
/** Every Overview panel over the November fixture (today 10 Nov), plus its loading, error and empty states. */
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  AwayThisWeek,
  CapacityWeekCard,
  FreeNextTwoWeeks,
  Greeting,
  KpiStrip,
  NeedsAttentionCard,
  TeamLoadCard,
  WeekStrip,
} from '@/features/overview';
import { REDUCED_MOTION_MEDIA_QUERY } from '@/lib/constants';

import { setMediaQuery } from './dom-setup';
import { renderOverview } from './overview-harness';

/** Long enough for the greeting to type in at 45 ms a letter. */
const TYPED_MS = 3000;

const loaded = () => waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());

describe('KpiStrip', () => {
  it('reads 6, 3, 1, 6 (and 61% utilised for phones)', async () => {
    renderOverview(<KpiStrip />);
    await loaded();
    const kpis = screen.getByRole('list', { name: 'Key figures' });
    const values = within(kpis)
      .getAllByRole('listitem')
      .map((item) => item.textContent);
    expect(values).toEqual([
      '6Team size',
      '3On leave today',
      '1Overloaded this week',
      '6Need attention',
      '61%Utilised',
    ]);
  });

  it('shows a skeleton while loading', () => {
    renderOverview(<KpiStrip />, 'loading');
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
  });

  it('shows the overview error with Retry', async () => {
    renderOverview(<KpiStrip />, 'error');
    expect(await screen.findByRole('alert')).toHaveTextContent('Couldn’t load the overview.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('shows zeros for an empty team', async () => {
    renderOverview(<KpiStrip />, 'empty');
    await loaded();
    expect(screen.getAllByRole('listitem')[0]).toHaveTextContent('0Team size');
  });
});

describe('Greeting', () => {
  afterEach(() => vi.useRealTimers());

  it('greets by the time of day with the team’s day underneath', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 10, 9, 0));
    renderOverview(<Greeting name="Vikram" />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Good morning, Vikram');
    expect(await screen.findByText('Tue 10 Nov · 3 working, 3 on leave')).toBeInTheDocument();
    expect(screen.getByText('Assigned').parentElement).toHaveTextContent('53%');
  });

  it('types the greeting in when motion is allowed, telling screen readers the whole line', async () => {
    setMediaQuery(REDUCED_MOTION_MEDIA_QUERY, false);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 10, 14, 0));
    renderOverview(<Greeting name="Vikram" />);
    const heading = screen.getByRole('heading', { level: 1 });
    expect(within(heading).getByText('Good afternoon, Vikram')).toHaveClass('sr-only');
    const typed = heading.querySelector('[aria-hidden="true"]');
    await waitFor(() => expect(typed).toHaveTextContent('Good afternoon, Vikram'), { timeout: TYPED_MS });
  });

  it('greets without a name when there is none', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 10, 19, 0));
    renderOverview(<Greeting name={null} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Good evening$/);
  });
});

describe('FreeNextTwoWeeks', () => {
  it('totals 15 person-days, most free first', async () => {
    renderOverview(<FreeNextTwoWeeks />);
    const card = await screen.findByRole('region', { name: 'Free next 2 weeks' });
    expect(card).toHaveTextContent('10–23 Nov');
    expect(card).toHaveTextContent('15 person-days');
    const rows = within(card).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual(['SASanskar9d', 'ADAditiya3d', 'YAYasir2d', 'SHShrey1d']);
  });

  it('says so when nobody is free', async () => {
    renderOverview(<FreeNextTwoWeeks />, 'empty');
    expect(await screen.findByText('No one has free days in the next 2 weeks.')).toBeInTheDocument();
  });
});

describe('TeamLoadCard', () => {
  it('shows 61% for November and one bar per person', async () => {
    renderOverview(<TeamLoadCard />);
    const card = await screen.findByRole('region', { name: 'Team load' });
    // Team load ÷ team available = 63 / 104 = 60.6% → 61% (reduced motion: the counter shows its final value).
    expect(card.querySelector('.tabular-nums')).toHaveTextContent(/^61%$/);
    expect(card).toHaveTextContent('November');
    expect(await within(card).findByRole('button', { name: 'Aditiya, 55%' })).toBeInTheDocument();
    expect(within(card).getAllByRole('button')).toHaveLength(6);
    expect(within(card).getByRole('link', { name: 'Open timeline' })).toHaveAttribute('href', '/timeline');
    expect(within(card).getByRole('link', { name: 'Open timeline' })).toHaveClass('size-11');
    expect(within(card).getByRole('link', { name: 'Open timeline' })).not.toHaveClass('app:size-8');
  });

  it('has an empty state', async () => {
    renderOverview(<TeamLoadCard />, 'empty');
    expect(await screen.findByText('No one to show yet.')).toBeInTheDocument();
  });
});

describe('CapacityWeekCard', () => {
  it('shows the week ring at 94%, tight', async () => {
    renderOverview(<CapacityWeekCard />);
    const card = await screen.findByRole('region', { name: 'Capacity this week' });
    expect(card).toHaveTextContent('10–13 Nov');
    expect(await within(card).findByRole('img')).toHaveAccessibleName(
      '16 of 17 available days assigned this week (Tight)',
    );
    expect(card).toHaveTextContent('Tight · 16 / 17 days');
    expect(card).toHaveTextContent('24 working');
    expect(card).toHaveTextContent('7 leave');
    expect(card).toHaveTextContent('3 free');
  });
});

describe('NeedsAttentionCard', () => {
  it('lists 80021 first and Aditiya once, last', async () => {
    renderOverview(<NeedsAttentionCard />);
    const card = await screen.findByRole('region', { name: 'Needs attention' });
    const rows = within(card).getAllByRole('listitem');
    expect(rows).toHaveLength(6);
    const firstRow = rows.at(0);
    const overloadedRow = rows.at(5);
    expect(firstRow).toBeDefined();
    expect(overloadedRow).toBeDefined();
    if (!firstRow || !overloadedRow) throw new Error('Expected attention rows');
    expect(firstRow).toHaveTextContent('80021 PA linked PHARMA Automation – Claims');
    expect(firstRow).toHaveTextContent('Overdue · Vaibhav · ended 4 Nov');
    // Truncated text can still be read in full on hover (QA-09).
    expect(firstRow.querySelector('[title]')).toHaveAttribute(
      'title',
      '80021 PA linked PHARMA Automation – Claims · Overdue · Vaibhav · ended 4 Nov',
    );
    const firstLink = within(firstRow).getByRole('link');
    expect(firstLink).toHaveAttribute('href', '/work?item=80021');
    expect(firstLink).toHaveClass('min-h-11');
    expect(within(firstLink).queryByRole('button')).not.toBeInTheDocument();

    expect(overloadedRow).toHaveTextContent('Overloaded 12–13 Nov');
    expect(overloadedRow).toHaveTextContent('Over · Aditiya · 200%');
    const overloadedLink = within(overloadedRow).getByRole('link');
    expect(overloadedLink).toHaveAttribute('href', '/timeline?person=aditiya&month=2026-11&day=2026-11-12');
    expect(overloadedLink).toHaveClass('min-h-11');
    expect(within(card).getByRole('link', { name: 'See all 6' })).toHaveAttribute('href', '/work');
  });

  it('resolves an entry for this session without dropping it from the list', async () => {
    const user = userEvent.setup();
    renderOverview(<NeedsAttentionCard />);
    const card = await screen.findByRole('region', { name: 'Needs attention' });
    expect(card).toHaveTextContent('0/6 resolved');
    const resolve = within(card).getByRole('button', {
      name: 'Mark resolved: 80021 PA linked PHARMA Automation – Claims',
    });
    await user.click(resolve);
    expect(card).toHaveTextContent('1/6 resolved');
    expect(resolve).toHaveAttribute('aria-pressed', 'true');
    await user.click(resolve);
    expect(card).toHaveTextContent('0/6 resolved');
  });

  it('remembers resolved entries for the session', async () => {
    const user = userEvent.setup();
    const first = renderOverview(<NeedsAttentionCard />);
    await user.click(await screen.findByRole('button', { name: 'Mark resolved: Overloaded 12–13 Nov' }));
    expect(window.sessionStorage.getItem('cp-resolved-attention')).toContain('overloaded-aditiya');
    first.unmount();
    renderOverview(<NeedsAttentionCard />);
    const reopen = await screen.findByRole('button', { name: 'Reopen: Overloaded 12–13 Nov' });
    await user.click(reopen);
    expect(screen.getByRole('region', { name: 'Needs attention' })).toHaveTextContent('0/6 resolved');
  });

  it('says when nothing needs attention', async () => {
    renderOverview(<NeedsAttentionCard />, 'empty');
    expect(await screen.findByText('Nothing needs attention. Every item is on track.')).toBeInTheDocument();
  });
});

describe('AwayThisWeek', () => {
  it('groups leave by type, the first group open', async () => {
    const user = userEvent.setup();
    renderOverview(<AwayThisWeek />);
    const card = await screen.findByRole('region', { name: 'Away this week' });
    const annual = within(card).getByRole('button', { name: /Annual leave/ });
    expect(annual).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByText('Shrey')).toBeVisible();
    const sick = within(card).getByRole('button', { name: /Sick leave/ });
    expect(sick).toHaveAttribute('aria-expanded', 'false');
    await user.click(sick);
    expect(sick).toHaveAttribute('aria-expanded', 'true');
    expect(within(card).getByText('Sanskar')).toBeVisible();
    expect(within(card).getByRole('button', { name: /Holidays/ })).toBeInTheDocument();
  });

  it('says when everyone is in', async () => {
    renderOverview(<AwayThisWeek />, 'empty');
    expect(await screen.findByText('Everyone is in this week.')).toBeInTheDocument();
  });
});

describe('WeekStrip', () => {
  it('shows the working week with its holiday, leave and overload', async () => {
    renderOverview(<WeekStrip />);
    const card = await screen.findByRole('region', { name: '9–15 Nov' });
    const days = within(card).getByRole('list', { name: 'Days' });
    expect(
      within(days)
        .getAllByRole('listitem')
        .map((c) => c.textContent),
    ).toEqual(['Mon9', 'Tue10', 'Wed11', 'Thu12', 'Fri13']);
    const events = within(within(card).getByRole('list', { name: 'This week' }))
      .getAllByRole('listitem')
      .map((e) => e.textContent);
    expect(events[0]).toBe('DeepavaliHoliday');
    expect(events).toContain('Shrey · Annual leave10–20 Nov');
    expect(events).toContain('Aditiya · 200%12–13 Nov');
  });

  it('marks today', async () => {
    renderOverview(<WeekStrip />);
    const days = await screen.findByRole('list', { name: 'Days' });
    expect(within(days).getAllByRole('listitem')[1]).toHaveAttribute('aria-current', 'date');
  });

  it('shows only the holiday for a team with no one on it', async () => {
    renderOverview(<WeekStrip />, 'empty');
    const events = await screen.findByRole('list', { name: 'This week' });
    expect(
      within(events)
        .getAllByRole('listitem')
        .map((e) => e.textContent),
    ).toEqual(['DeepavaliHoliday']);
  });
});
