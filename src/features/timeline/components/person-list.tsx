'use client';

import { cva } from 'class-variance-authority';

import { InitialsAvatar } from '@/components/initials-avatar';

import { TIMELINE_COPY } from '../constants/timeline-copy';
import type { TimelineView } from '../types/timeline-view';

type TimelinePerson = TimelineView['people'][number];

const personVariants = cva(
  'flex min-h-11 shrink-0 items-center gap-2.5 rounded-control px-2 py-1.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring lg:w-full',
  {
    variants: {
      selected: {
        true: 'bg-foreground text-background',
        false: 'bg-transparent hover:bg-muted max-lg:bg-card max-lg:shadow-card',
      },
    },
  },
);

interface PersonListProps {
  people: TimelinePerson[];
  selectedId: string | null;
  onPick: (slug: string) => void;
}

/**
 * The team list (canvas: a card of people on desktop, a row of scrolling chips on phones). Each person is a
 * toggle button; the selected one is solid ink. "Over" or "Leave" flags who needs a look this month.
 */
export function PersonList({ people, selectedId, onPick }: PersonListProps) {
  return (
    <nav
      aria-label={TIMELINE_COPY.team}
      className="rounded-card-mobile lg:w-56 lg:shrink-0 lg:self-start lg:rounded-card lg:bg-card lg:p-4 lg:shadow-card"
    >
      <h2 className="mb-2 px-1.5 text-sm font-medium max-lg:sr-only">{TIMELINE_COPY.team}</h2>
      <ul className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:gap-0.5 lg:overflow-visible lg:pb-0">
        {people.map((p) => {
          const selected = p.id === selectedId;
          return (
            <li key={p.id} className="shrink-0">
              <button
                type="button"
                aria-pressed={selected}
                onClick={() => onPick(p.slug)}
                className={personVariants({ selected })}
              >
                <InitialsAvatar initials={p.initials} />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-sm">{p.name}</span>
                  <span className="truncate text-xs opacity-75 max-lg:hidden">
                    {p.skills.join(', ') || p.role}
                  </span>
                </span>
                {p.flag && (
                  <span className="ml-auto pl-1 text-xs opacity-80">{TIMELINE_COPY.flag[p.flag]}</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
