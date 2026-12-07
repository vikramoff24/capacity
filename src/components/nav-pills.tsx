'use client';

import { type ReactNode, useRef, useState } from 'react';

import { cva } from 'class-variance-authority';
import { SettingsIcon } from 'lucide-react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';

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

/** Lazy-loaded bottom sheet so Radix Dialog stays out of every route's first-load JS budget. */
const LazyMoreSheet = dynamic(() => import('./mobile-more-sheet').then((mod) => mod.MobileMoreSheet), {
  ssr: false,
});

export interface NavItem {
  href: string;
  label: string;
  /** Other routes this item counts as current for. */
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
const MORE_LABEL = 'More';
const MORE_ROUTES = ['/people', '/reports', SETTINGS_HREF, '/settings/import'] as const;

/** Bottom pill nav links, below the `app` breakpoint (paired with the More menu trigger). */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/work', label: 'Work' },
  { href: '/leave', label: 'Leave' },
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
        top: 'inline-flex min-h-11 items-center px-3.5 text-sm',
        bottom: 'grid min-h-11 flex-1 place-items-center text-xs',
      },
      active: {
        true: 'text-background',
        false: 'text-muted-foreground hover:text-foreground',
      },
    },
  },
);

const settingsButtonVariants = cva('hidden h-11 rounded-pill px-4 shadow-card app:inline-flex', {
  variants: {
    active: {
      true: 'bg-foreground text-background hover:bg-foreground/90 hover:text-background',
      false: 'bg-card text-foreground hover:bg-muted hover:text-foreground',
    },
  },
});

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
  const [open, setOpen] = useState(false);
  const [hasOpened, setHasOpened] = useState(false);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const settingsActive = matchesRoute(SETTINGS_HREF, pathname);
  const moreActive = MORE_ROUTES.some((route) => matchesRoute(route, pathname));

  const openMore = () => {
    setHasOpened(true);
    setOpen(true);
  };

  return (
    <>
      <nav aria-label={NAV_LABEL} className="hidden gap-1 rounded-pill bg-card p-1 shadow-card app:flex">
        <PillList items={TOP_NAV_ITEMS} place="top" pathname={pathname} />
      </nav>
      <div className="flex items-center gap-2">
        <Button asChild className={settingsButtonVariants({ active: settingsActive })}>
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
        <button
          ref={moreRef}
          type="button"
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-current={moreActive ? 'page' : undefined}
          onClick={openMore}
          className={pillVariants({ place: 'bottom', active: moreActive })}
        >
          {moreActive && <NavPillIndicator place="bottom" className={NAV_PILL_CLASS} />}
          {MORE_LABEL}
        </button>
      </nav>
      {hasOpened && (
        <LazyMoreSheet
          open={open}
          onOpenChange={setOpen}
          pathname={pathname}
          onReturnFocus={() => moreRef.current?.focus()}
        />
      )}
    </>
  );
}
