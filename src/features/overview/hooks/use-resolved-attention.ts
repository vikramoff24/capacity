'use client';

import { useSyncExternalStore } from 'react';

/**
 * "Resolve" on a Needs attention entry only marks it for this browser session (plan Task 15): it changes no
 * data. The ids live in sessionStorage, so they survive navigation and reload but not a new tab.
 */
const STORAGE_KEY = 'cp-resolved-attention';
const EMPTY: ReadonlySet<string> = new Set();

let resolved: ReadonlySet<string> | null = null;
const listeners = new Set<() => void>();

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

function load(): ReadonlySet<string> {
  try {
    const parsed: unknown = JSON.parse(storage()?.getItem(STORAGE_KEY) ?? '[]');
    return new Set(Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return EMPTY;
  }
}

function snapshot(): ReadonlySet<string> {
  resolved ??= load();
  return resolved;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Marks `id` resolved, or reopens it when it already is. */
export function toggleResolved(id: string): void {
  const next = new Set(snapshot());
  if (next.has(id)) next.delete(id);
  else next.add(id);
  resolved = next;
  try {
    storage()?.setItem(STORAGE_KEY, JSON.stringify([...next]));
  } catch {
    // Storage full or blocked: the mark still holds until reload.
  }
  listeners.forEach((listener) => listener());
}

/** The Needs attention ids resolved in this session. */
export function useResolvedAttention(): ReadonlySet<string> {
  return useSyncExternalStore(subscribe, snapshot, () => EMPTY);
}
