'use client';

import type { ReactNode } from 'react';

import { cva } from 'class-variance-authority';
import { SettingsIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/cn';

/** The solid ink pill behind the active nav item. */
const NAV_PILL_CLASS = 'absolute inset-0 -z-10 rounded-pill bg-foreground';

/**
 * The sliding pill loads after first paint (it needs the animation engine, which would push every page
 * over its first-load budget); until then the same pill is drawn without motion.
 */
const NavPillIndicator = dynamic(() => import('./nav-pill-indicator').then((mod) => mod.NavPillIndicator), {
  ssr: false,
  loading: () => <span className={NAV_PILL_CLASS} />,
});

export interface NavItem {
  href: string;
  label: string;
  /** Other routes this item counts as current for (the bottom nav's More). */
  alsoActiveOn?: string[];
}

/** Top nav, at or above the `app` breakpoint (canvas "Overview — desktop"). */
export const TOP_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/work', label: 'Work' },
  { href: '/people', label: 'People' },
  { href: '/leave', label: 'Leave' },
  { href: '/reports', label: 'Reports' },
];

export const SETTINGS_HREF = '/settings';
const SETTINGS_LABEL = 'Settings';
const NAV_LABEL = 'Main';

/** Bottom pill nav, below the `app` breakpoint (canvas "Overview — mobile"). */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/work', label: 'Work' },
  { href: '/leave', label: 'Leave' },
  { href: SETTINGS_HREF, label: 'More', alsoActiveOn: ['/people', '/reports'] },
];

const matchesRoute = (route: string, pathname: string): boolean =>
  route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`);

/** Whether `item` is the current page for `pathname` (nested routes count). */
export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
  [item.href, ...(item.alsoActiveOn ?? [])].some((route) => matchesRoute(route, pathname));

const pillVariants = cva(
  'relative isolate rounded-pill outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring',
  {
    variants: {
      place: {
        top: 'px-3.5 py-1.5 text-sm',
        bottom: 'grid min-h-11 flex-1 place-items-center text-xs',
      },
      active: {
        true: 'text-background',
        false: 'text-muted-foreground hover:text-foreground',
      },
    },
  },
);

interface PillListProps {
  items: NavItem[];
  place: 'top' | 'bottom';
  pathname: string;
}

/** The links of one nav; the solid ink pill slides to the active item with a slight overshoot. */
function PillList({ items, place, pathname }: PillListProps) {
  return items.map((item) => {
    const active = isNavItemActive(item, pathname);
    return (
      <Link
        key={item.href + item.label}
        href={item.href}
        aria-current={active ? 'page' : undefined}
        className={pillVariants({ place, active })}
      >
        {active && <NavPillIndicator place={place} className={NAV_PILL_CLASS} />}
        {item.label}
      </Link>
    );
  });
}

export interface NavPillsProps {
  /** Optional signed-in user menu rendered at the right end of the action bar. */
  userMenu?: ReactNode;
}

/**
 * App navigation per the canvas: pill nav + Settings + theme toggle on top at or above the `app`
 * breakpoint, and a floating bottom pill nav below it. Render it inside the header row; the bottom
 * nav is fixed, so the page needs bottom padding on phones.
 */
export function NavPills({ userMenu }: NavPillsProps) {
  const pathname = usePathname();
  const settingsActive = matchesRoute(SETTINGS_HREF, pathname);

  return (
    <>
      <nav aria-label={NAV_LABEL} className="hidden gap-1 rounded-pill bg-card p-1 shadow-card app:flex">
        <PillList items={TOP_NAV_ITEMS} place="top" pathname={pathname} />
      </nav>
      <div className="flex items-center gap-2">
        <Button
          asChild
          variant="outline"
          className={cn(
            'hidden h-11 rounded-pill border-0 bg-card px-4 shadow-card app:inline-flex',
            settingsActive && 'bg-foreground text-background hover:bg-foreground/90 hover:text-background',
          )}
        >
          <Link href={SETTINGS_HREF} aria-current={settingsActive ? 'page' : undefined}>
            <SettingsIcon aria-hidden />
            {SETTINGS_LABEL}
          </Link>
        </Button>
        <ThemeToggle />
        {userMenu}
      </div>
      <nav
        aria-label={NAV_LABEL}
        className="fixed inset-x-3 bottom-3 z-40 flex justify-between rounded-pill bg-card p-1 shadow-card app:hidden"
      >
        <PillList items={BOTTOM_NAV_ITEMS} place="bottom" pathname={pathname} />
      </nav>
    </>
  );
}
