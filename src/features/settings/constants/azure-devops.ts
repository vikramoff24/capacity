import type { AdoErrorCode } from '@/integrations/azure-devops/types';

/** Copy for every code the Azure DevOps settings actions return (safe to show; never contains the token). */
export const ADO_ERROR_MESSAGES: Record<AdoErrorCode, string> = {
  UNAUTHORIZED:
    "Azure DevOps didn't accept the token. Check that it hasn't expired or been revoked and that it has the Work Items scope.",
  FORBIDDEN:
    "The token can't read work items in this project. Check its Work Items scope and your organisation's policies.",
  NOT_FOUND: "Couldn't find that organisation or project. Check the address and the project name.",
  RATE_LIMITED: 'Azure DevOps is busy right now. Try again in a minute.',
  UNAVAILABLE: "Couldn't reach Azure DevOps. Try again in a minute.",
  BAD_RESPONSE: "Azure DevOps sent an answer we couldn't read. Check the organisation address.",
};

export const SETTINGS_MESSAGES = {
  INVALID_INPUT: 'Check the highlighted fields.',
  TEAM_NOT_FOUND: "That team doesn't exist.",
  NOT_FOUND: "There's no Azure DevOps connection for this team.",
  TOKEN_EXPIRED: 'That expiry date has already passed. Create a new token.',
  UNEXPECTED: 'Something went wrong. Try again.',
} as const;

/** Invalidated after a connection change; replace with `queryKeys.settings` once `src/lib/query-keys.ts` exists. */
export const SETTINGS_QUERY_KEY = ['settings'] as const;
