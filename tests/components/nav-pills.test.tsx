// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { NavPills } from '@/components/nav-pills';

import './dom-setup';

const pathname = vi.hoisted(() => ({ current: '/' }));
vi.mock('next/navigation', () => ({ usePathname: () => pathname.current }));

const [topNav, bottomNav] = ['top', 'bottom'] as const;
const navs = () => {
  const [top, bottom] = screen.getAllByRole('navigation', { name: 'Main' });
  return { [topNav]: top!, [bottomNav]: bottom! };
};

describe('NavPills', () => {
  beforeEach(() => {
    pathname.current = '/';
  });

  it('renders the six top items as links', () => {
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
      expect(top.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('renders the five bottom items as links, More going to Settings', () => {
    render(<NavPills />);
    const bottom = within(navs().bottom);
    expect(bottom.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Overview',
      'Timeline',
      'Work',
      'Leave',
      'More',
    ]);
    expect(bottom.getByRole('link', { name: 'More' })).toHaveAttribute('href', '/settings');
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
    expect(actions).not.toBeNull();
    expect(within(actions!).getByRole('button', { name: 'Toggle theme' })).toBeInTheDocument();
    expect(within(actions!).getByRole('button', { name: 'Account' })).toBeInTheDocument();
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

  it('marks More on mobile for pages that are not in the bottom nav', () => {
    pathname.current = '/reports';
    render(<NavPills />);
    expect(within(navs().bottom).getByRole('link', { name: 'More' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('link', { name: 'Settings' })).not.toHaveAttribute('aria-current');
  });

  it.each(['/settings', '/settings/import'])('shows Settings as the current page on %s', (path) => {
    pathname.current = path;
    render(<NavPills />);
    const settings = screen.getByRole('link', { name: 'Settings' });
    expect(settings).toHaveAttribute('aria-current', 'page');
    expect(settings).toHaveClass('bg-foreground', 'text-background');
  });
});
