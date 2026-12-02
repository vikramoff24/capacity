import { cva } from 'class-variance-authority';

import { cn } from '@/lib/cn';

const avatarVariants = cva('grid shrink-0 place-items-center rounded-full font-semibold', {
  variants: {
    size: { sm: 'size-7 text-xs', lg: 'size-16 text-xl font-medium' },
    tone: { brand: 'bg-brand text-brand-foreground', quiet: 'bg-muted text-foreground' },
  },
  defaultVariants: { size: 'sm', tone: 'brand' },
});

/** Initials in a circle (no photos: the canvas uses initials). Decorative; the name is always shown beside it. */
export function InitialsAvatar({
  initials,
  size,
  tone,
  className,
}: {
  initials: string;
  size?: 'sm' | 'lg';
  tone?: 'brand' | 'quiet';
  className?: string;
}) {
  return (
    <span aria-hidden="true" className={cn(avatarVariants({ size, tone }), className)}>
      {initials}
    </span>
  );
}
