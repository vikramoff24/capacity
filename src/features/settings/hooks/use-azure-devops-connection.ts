'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useTeamId } from '@/hooks/use-team-id';
import { unwrapAction } from '@/lib/action-result';
import { queryKeys } from '@/lib/query-keys';

import {
  disconnectAzureDevOps,
  replaceAzureDevOpsToken,
  saveAzureDevOpsConnection,
  testAzureDevOpsConnection,
} from '../actions/azure-devops-actions';
import type {
  DisconnectInput,
  ReplaceTokenInput,
  SaveConnectionInput,
  TestConnectionInput,
} from '../schema/connection-schema';

/**
 * Mutations for the Azure DevOps connection card. A failed action becomes the mutation's error (an
 * `ActionError` with `code` and `message`). `test` changes nothing; the others invalidate the settings query.
 */
export function useAzureDevOpsConnection() {
  const queryClient = useQueryClient();
  const teamId = useTeamId();
  const invalidateSettings = () => queryClient.invalidateQueries({ queryKey: queryKeys.settings(teamId) });

  const test = useMutation({
    mutationFn: async (input: TestConnectionInput) => unwrapAction(await testAzureDevOpsConnection(input)),
  });
  const save = useMutation({
    mutationFn: async (input: SaveConnectionInput) => unwrapAction(await saveAzureDevOpsConnection(input)),
    onSuccess: invalidateSettings,
  });
  const replaceToken = useMutation({
    mutationFn: async (input: ReplaceTokenInput) => unwrapAction(await replaceAzureDevOpsToken(input)),
    onSuccess: invalidateSettings,
  });
  const disconnect = useMutation({
    mutationFn: async (input: DisconnectInput) => unwrapAction(await disconnectAzureDevOps(input)),
    onSuccess: invalidateSettings,
  });

  return { test, save, replaceToken, disconnect };
}
