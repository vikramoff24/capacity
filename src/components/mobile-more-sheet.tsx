'use client';

import { XIcon } from 'lucide-react';
import Link from 'next/link';

import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { cn } from '@/lib/cn';

const SETTINGS_HREF = '/settings';
const MORE_LABEL = 'More';
const MORE_NAV_LABEL = 'More pages';
const MORE_DESCRIPTION = 'People, Reports, Settings and Import';
const CLOSE_MENU_LABEL = 'Close menu';

const MORE_NAV_ITEMS = [
  { href: '/people', label: 'People' },
  { href: '/reports', label: 'Reports' },
  { href: SETTINGS_HREF, label: 'Settings' },
  { href: '/settings/import', label: 'Import' },
] as const;

const isActiveRoute = (href: string, pathname: string): boolean =>
  href === SETTINGS_HREF ? pathname === SETTINGS_HREF : pathname === href || pathname.startsWith(`${href}/`);

export interface MobileMoreSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pathname: string;
  onReturnFocus: () => void;
}

/** Mobile "More" bottom sheet reaching secondary navigation destinations. */
export function MobileMoreSheet({ open, onOpenChange, pathname, onReturnFocus }: MobileMoreSheetProps) {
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
            const active = isActiveRoute(item.href, pathname);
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
}
