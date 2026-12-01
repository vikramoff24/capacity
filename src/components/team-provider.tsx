'use client';

import type { ReactNode } from 'react';

import { TeamContext } from '@/lib/team-context';

/** Sets the team the hooks below it read and write. */
export function TeamProvider({ teamId, children }: { teamId: string; children: ReactNode }) {
  return <TeamContext.Provider value={teamId}>{children}</TeamContext.Provider>;
}
