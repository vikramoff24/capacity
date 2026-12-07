// @vitest-environment jsdom
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NavPills } from '@/components/nav-pills';

import './dom-setup';

const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

const [topNav, bottomNav] = ['top', 'bottom'] as const;
const navs = () => {
  const [top, bottom] = screen.getAllByRole('navigation', { name: 'Main' });
  if (!top || !bottom) throw new Error('Expected top and bottom navs');
  return { [topNav]: top, [bottomNav]: bottom };
};

describe('NavPills', () => {
  beforeEach(() => {
    pathname.current = '/';
  });

  it('renders the six top items as 44px+ links', () => {
    render(<NavPills />);
    const top = within(navs().top);
    const expected = [
      ['Overview', '/'],
      ['Timeline', '/timeline'],
      ['Work', '/work'],
      ['People', '/people'],
      ['Leave', '/leave'],
      ['Reports', '/reports'],
    ];
    expect(top.getAllByRole('link')).toHaveLength(expected.length);
    for (const [name, href] of expected) {
      const link = top.getByRole('link', { name });
      expect(link).toHaveAttribute('href', href);
      expect(link).toHaveClass('min-h-11');
    }
  });

  it('renders four bottom links and a More menu trigger button on mobile', async () => {
    const user = userEvent.setup();
    render(<NavPills />);
    const bottom = within(navs().bottom);
    expect(bottom.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Overview',
      'Timeline',
      'Work',
      'Leave',
    ]);

    const more = bottom.getByRole('button', { name: 'More' });
    expect(more).toHaveClass('min-h-11');
    expect(more).toHaveAttribute('aria-expanded', 'false');

    await user.click(more);
    const dialog = await screen.findByRole('dialog', { name: 'More' });
    expect(more).toHaveAttribute('aria-expanded', 'true');

    const menuLinks = within(dialog).getAllByRole('link');
    expect(menuLinks.map((link) => [link.textContent, link.getAttribute('href')])).toEqual([
      ['People', '/people'],
      ['Reports', '/reports'],
      ['Settings', '/settings'],
      ['Import', '/settings/import'],
    ]);
    for (const link of menuLinks) {
      expect(link).toHaveClass('min-h-11');
    }
    expect(within(dialog).getByRole('button', { name: 'Close menu' })).toHaveClass('size-11');
  });

  it('closes the mobile More menu on Escape and returns focus to More', async () => {
    const user = userEvent.setup();
    render(<NavPills />);
    const more = within(navs().bottom).getByRole('button', { name: 'More' });
    await user.click(more);
    await screen.findByRole('dialog', { name: 'More' });

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'More' })).not.toBeInTheDocument());
    expect(more).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => expect(more).toHaveFocus());
  });

  it('closes the mobile More menu when a destination link is clicked', async () => {
    const user = userEvent.setup();
    render(<NavPills />);
    const more = within(navs().bottom).getByRole('button', { name: 'More' });
    await user.click(more);
    const dialog = await screen.findByRole('dialog', { name: 'More' });
    await user.click(within(dialog).getByRole('link', { name: 'People' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'More' })).not.toBeInTheDocument());
  });

  it('has a Settings link and the theme toggle', () => {
    render(<NavPills />);
    expect(screen.getByRole('link', { name: 'Settings' })).toHaveAttribute('href', '/settings');
    expect(screen.getByRole('button', { name: 'Toggle theme' })).toBeInTheDocument();
  });

  it('renders an optional user menu alongside Settings and the theme toggle', () => {
    render(<NavPills userMenu={<button type="button">Account</button>} />);
    const settings = screen.getByRole('link', { name: 'Settings' });
    const actions = settings.parentElement;
    if (!actions) throw new Error('Expected actions container');
    expect(within(actions).getByRole('button', { name: 'Toggle theme' })).toBeInTheDocument();
    expect(within(actions).getByRole('button', { name: 'Account' })).toBeInTheDocument();
  });

  it('marks the current page with aria-current, including nested routes', () => {
    pathname.current = '/timeline/aditiya';
    render(<NavPills />);
    const { top, bottom } = navs();
    expect(within(top).getByRole('link', { name: 'Timeline' })).toHaveAttribute('aria-current', 'page');
    expect(within(top).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    expect(within(bottom).getByRole('link', { name: 'Timeline' })).toHaveAttribute('aria-current', 'page');
  });

  it('marks Overview only on the home route', () => {
    render(<NavPills />);
    const top = within(navs().top);
    expect(top.getByRole('link', { name: 'Overview' })).toHaveAttribute('aria-current', 'page');
    expect(top.getByRole('link', { name: 'Work' })).not.toHaveAttribute('aria-current');
  });

  it.each([
    ['/people', 'People'],
    ['/reports', 'Reports'],
    ['/settings', 'Settings'],
    ['/settings/import', 'Import'],
  ])('marks More active on mobile for %s and marks %s current inside the menu', async (path, label) => {
    const user = userEvent.setup();
    pathname.current = path;
    render(<NavPills />);
    const more = within(navs().bottom).getByRole('button', { name: 'More' });
    expect(more).toHaveAttribute('aria-current', 'page');

    await user.click(more);
    const dialog = await screen.findByRole('dialog', { name: 'More' });
    expect(within(dialog).getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    if (path === '/settings/import') {
      expect(within(dialog).getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
    }
  });

  it.each(['/settings', '/settings/import'])('shows Settings as the current page on %s', (path) => {
    pathname.current = path;
    render(<NavPills />);
    const settings = screen.getByRole('link', { name: 'Settings' });
    expect(settings).toHaveAttribute('aria-current', 'page');
    expect(settings).toHaveClass('bg-foreground', 'text-background');
    expect(settings).not.toHaveClass('dark:bg-input/30', 'dark:hover:bg-input/50');
  });

  it('uses card and foreground styling on Settings when another route is active', () => {
    pathname.current = '/';
    render(<NavPills />);
    const settings = screen.getByRole('link', { name: 'Settings' });
    expect(settings).not.toHaveAttribute('aria-current');
    expect(settings).toHaveClass('bg-card', 'text-foreground');
    expect(settings).not.toHaveClass('bg-foreground', 'dark:bg-input/30', 'dark:hover:bg-input/50');
  });
});
