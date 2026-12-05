'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { useTeamId } from '@/hooks/use-team-id';
import { LOAD_VIEWS, teamInput } from '@/lib/query-keys';

import {
  createWorkItem,
  removeAllocation,
  saveWorkItemDetails,
  setAllocation,
  updateWorkItem,
} from '../actions/work-item-actions';
import type { CreateWorkItemInput } from '../schema/work-item-schema';

/*
 * Dates, allocations and effort change load, health and period figures, so every work-item write
 * invalidates the load views: overview, timeline, people, work items and reports.
 */

/** Adds a manual work item. */
export function useCreateWorkItem() {
  const teamId = useTeamId();
  return useActionMutation({
    action: (input: CreateWorkItemInput) => createWorkItem({ ...input, ...teamInput(teamId) }),
    invalidates: LOAD_VIEWS,
  });
}

/** Changes a work item's dates, title, state, estimate or notes. */
export function useUpdateWorkItem() {
  return useActionMutation({ action: updateWorkItem, invalidates: LOAD_VIEWS });
}

/** Assigns a person (or changes their pinned %). */
export function useSetAllocation() {
  return useActionMutation({ action: setAllocation, invalidates: LOAD_VIEWS });
}

/** Saves work-item details and assignee shares atomically with a single view invalidation. */
export function useSaveWorkItemDetails() {
  return useActionMutation({ action: saveWorkItemDetails, invalidates: LOAD_VIEWS });
}

/** Unassigns a person. */
export function useRemoveAllocation() {
  return useActionMutation({ action: removeAllocation, invalidates: LOAD_VIEWS });
}
