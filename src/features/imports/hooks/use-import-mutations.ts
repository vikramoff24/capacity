'use client';

import { useActionMutation } from '@/hooks/use-action-mutation';
import { ALL_VIEWS } from '@/lib/query-keys';

import { confirmImport, previewImport } from '../actions/import-actions';

/** Uploads a file and returns its preview; nothing is written, so nothing is invalidated. */
export function usePreviewImport() {
  return useActionMutation({ action: previewImport, invalidates: [] });
}

/** Commits a previewed import; it can change every screen. */
export function useConfirmImport() {
  return useActionMutation({ action: confirmImport, invalidates: ALL_VIEWS });
}
