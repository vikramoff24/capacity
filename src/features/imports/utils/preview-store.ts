import type { ImportPreview } from '@/import/types';

import type { ImportKind } from '../schema/import-schema';

/** How long a preview waits for Confirm before it must be uploaded again. */
export const PREVIEW_TTL_MS = 30 * 60 * 1000;

export interface StoredPreview {
  orgId: string;
  teamId: string;
  kind: ImportKind;
  preview: ImportPreview;
  expiresAt: number;
}

/*
 * In-process store between `previewImport` and `confirmImport`.
 * TODO(CAP-17): this only works on a single server instance (local, mock mode). Before hosting on several
 * instances, keep previews in the database (a table needs a migration) or re-parse the file on confirm.
 */
const previews = new Map<string, StoredPreview>();

const keyOf = (orgId: string, previewId: string) => `${orgId}:${previewId}`;

function dropExpired(now: number): void {
  for (const [key, stored] of previews) if (stored.expiresAt <= now) previews.delete(key);
}

/** Keeps a preview for this organisation and returns its id. */
export function savePreview(entry: Omit<StoredPreview, 'expiresAt'>, now: number = Date.now()): string {
  dropExpired(now);
  const previewId = crypto.randomUUID();
  previews.set(keyOf(entry.orgId, previewId), { ...entry, expiresAt: now + PREVIEW_TTL_MS });
  return previewId;
}

/** The organisation's preview with that id, or `undefined` (unknown, expired or another organisation's). */
export function findPreview(
  orgId: string,
  previewId: string,
  now: number = Date.now(),
): StoredPreview | undefined {
  dropExpired(now);
  return previews.get(keyOf(orgId, previewId));
}

/** Forgets a preview once it has been committed. */
export function dropPreview(orgId: string, previewId: string): void {
  previews.delete(keyOf(orgId, previewId));
}
