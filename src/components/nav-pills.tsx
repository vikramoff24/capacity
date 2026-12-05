'use client';

import { lazy, type ReactNode, Suspense, useRef, useState } from 'react';

import { cva } from 'class-variance-authority';
import { SettingsIcon, XIcon } from 'lucide-react';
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
export const IMPORT_HREF = '/settings/import';
const SETTINGS_LABEL = 'Settings';
const NAV_LABEL = 'Main';
const MORE_LABEL = 'More';
const MORE_NAV_LABEL = 'More pages';
const MORE_DESCRIPTION = 'People, Reports, Settings and Import';
const CLOSE_MENU_LABEL = 'Close menu';

/** Bottom pill nav links, below the `app` breakpoint (paired with the More menu trigger). */
export const BOTTOM_NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Overview' },
  { href: '/timeline', label: 'Timeline' },
  { href: '/work', label: 'Work' },
  { href: '/leave', label: 'Leave' },
];

/** Routes reachable from the mobile bottom nav's More sheet. */
export const MORE_NAV_ITEMS: NavItem[] = [
  { href: '/people', label: 'People' },
  { href: '/reports', label: 'Reports' },
  { href: SETTINGS_HREF, label: SETTINGS_LABEL },
  { href: IMPORT_HREF, label: 'Import' },
];

const matchesRoute = (route: string, pathname: string): boolean =>
  route === '/' ? pathname === '/' : pathname === route || pathname.startsWith(`${route}/`);

const isMoreMenuItemActive = (item: NavItem, pathname: string): boolean =>
  item.href === SETTINGS_HREF ? pathname === SETTINGS_HREF : matchesRoute(item.href, pathname);

/** Whether `item` is the current page for `pathname` (nested routes count). */
export const isNavItemActive = (item: NavItem, pathname: string): boolean =>
  [item.href, ...(item.alsoActiveOn ?? [])].some((route) => matchesRoute(route, pathname));

/** Lazy-loaded bottom sheet so Radix Dialog stays out of every route's first-load JS budget. */
const LazyMoreSheet = lazy(async () => {
  const { Sheet, SheetClose, SheetContent, SheetDescription, SheetHeader, SheetTitle } =
    await import('@/components/ui/sheet');
  return {
    default: function MoreSheet({
      open,
      onOpenChange,
      pathname,
      onReturnFocus,
    }: {
      open: boolean;
      onOpenChange: (open: boolean) => void;
      pathname: string;
      onReturnFocus: () => void;
    }) {
      return (
        <Sheet open={open} onOpenChange={onOpenChange}>
          <SheetContent
            side="bottom"
            showCloseButton={false}
            onCloseAutoFocus={(e) => {
              e.preventDefault();
              onReturnFocus();
            }}
            className="rounded-t-card bg-card p-card pb-8"
          >
            <SheetHeader className="flex-row items-center justify-between gap-3 p-0">
              <SheetTitle className="text-base font-medium">{MORE_LABEL}</SheetTitle>
              <SheetDescription className="sr-only">{MORE_DESCRIPTION}</SheetDescription>
              <SheetClose asChild>
                <button
                  type="button"
                  aria-label={CLOSE_MENU_LABEL}
                  className="grid size-11 place-items-center rounded-full outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <XIcon aria-hidden className="size-4" />
                </button>
              </SheetClose>
            </SheetHeader>
            <nav aria-label={MORE_NAV_LABEL} className="flex flex-col gap-1.5">
              {MORE_NAV_ITEMS.map((item) => {
                const active = isMoreMenuItemActive(item, pathname);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? 'page' : undefined}
                    onClick={() => onOpenChange(false)}
                    className={cn(
                      'flex min-h-11 items-center rounded-control px-4 text-sm font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      active ? 'bg-foreground text-background' : 'text-foreground hover:bg-muted',
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </SheetContent>
        </Sheet>
      );
    },
  };
});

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
  const moreActive = MORE_NAV_ITEMS.some((item) => matchesRoute(item.href, pathname));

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
        <Suspense fallback={null}>
          <LazyMoreSheet
            open={open}
            onOpenChange={setOpen}
            pathname={pathname}
            onReturnFocus={() => moreRef.current?.focus()}
          />
        </Suspense>
      )}
    </>
  );
}
