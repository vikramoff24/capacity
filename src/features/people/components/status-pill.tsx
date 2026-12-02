import { cva } from 'class-variance-authority';

import type { PersonStatus } from '../types/people-view';
import { STATUS_LABEL } from '../utils/people-display';

/** Canvas colours: on leave ink, overloaded orange, free yellow, busy quiet. Always a word, never colour alone. */
const statusVariants = cva('inline-flex rounded-pill px-2.5 py-0.5 text-xs whitespace-nowrap', {
  variants: {
    status: {
      on_leave: 'bg-foreground text-background',
      overloaded: 'bg-over text-brand-foreground',
      busy: 'bg-muted text-foreground',
      free: 'bg-brand text-brand-foreground',
      inactive: 'border border-dashed border-muted-foreground text-muted-foreground',
    } satisfies Record<PersonStatus, string>,
  },
});

export function StatusPill({ status }: { status: PersonStatus }) {
  return <span className={statusVariants({ status })}>{STATUS_LABEL[status]}</span>;
}
