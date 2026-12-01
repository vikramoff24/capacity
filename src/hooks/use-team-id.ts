'use client';

import { useContext } from 'react';

import { TeamContext } from '@/lib/team-context';

/** The team id for query keys and requests (`current` unless a `<TeamProvider>` sets one). */
export function useTeamId(): string {
  return useContext(TeamContext);
}
