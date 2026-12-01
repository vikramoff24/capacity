'use client';

import { createContext } from 'react';

import { CURRENT_TEAM } from './query-keys';

/**
 * The team the page shows. Query keys and requests carry it; `current` (the default) means the
 * organisation's first team, which is the only team in stage 1a.
 */
export const TeamContext = createContext<string>(CURRENT_TEAM);
