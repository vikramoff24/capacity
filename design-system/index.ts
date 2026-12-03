/**
 * The component bundle published to the canvas Design System (plan Task 18): the app's shared components and
 * the shadcn/ui primitives they use. Only components that run outside Next.js belong here: anything that needs
 * next/*, Clerk, the query client or mock mode (providers, NavPills, the lazy wrappers) stays out.
 * `pnpm design-system:build` bundles this file; React is external (the canvas provides it).
 */
export { Bars } from '@/components/bars';
export { ChoicePills } from '@/components/choice-pills';
export { Confetti } from '@/components/confetti';
export { CountUp } from '@/components/count-up';
export { FilterChips } from '@/components/filter-chips';
export { FormField } from '@/components/form-field';
export { HealthChip, healthChipVariants } from '@/components/health-chip';
export { InitialsAvatar } from '@/components/initials-avatar';
export { controlClass, Field } from '@/components/labelled-field';
export { NavPillIndicator } from '@/components/nav-pill-indicator';
export { PanelCard, PanelSkeleton } from '@/components/panel-card';
export { QueryState } from '@/components/query-state';
export { Ring } from '@/components/ring';
export { ThemeToggle } from '@/components/theme-toggle';
export * from '@/components/ui/badge';
export * from '@/components/ui/button';
export * from '@/components/ui/calendar';
export * from '@/components/ui/card';
export * from '@/components/ui/dialog';
export * from '@/components/ui/dropdown-menu';
export * from '@/components/ui/input';
export * from '@/components/ui/label';
export * from '@/components/ui/popover';
export * from '@/components/ui/select';
export * from '@/components/ui/separator';
export * from '@/components/ui/sheet';
export * from '@/components/ui/skeleton';
export * from '@/components/ui/sonner';
export * from '@/components/ui/switch';
export * from '@/components/ui/table';
export * from '@/components/ui/tabs';
export * from '@/components/ui/tooltip';
export { useMediaQuery } from '@/hooks/use-media-query';
export { ReducedMotionProvider, useReducedMotion } from '@/hooks/use-reduced-motion';
export { cn } from '@/lib/cn';
