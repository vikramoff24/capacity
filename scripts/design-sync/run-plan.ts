/**
 * `pnpm design-sync:plan --canvas-version <v> [--ds-tokens-file <path> | --ds-tokens-hash <h>] [--merged]`
 *
 * Prints, as JSON, the sync actions for the repo as it is now, plus the repo hashes to record in
 * design/sync-state.json once those actions are done. The canvas version and the Design System's tokens come in
 * as arguments: only Claude (the design-sync skill) can read them from claude.ai, never CI.
 * Without `--merged`/`--no-merged`, "merged since last sync" means HEAD has commits newer than `lastSyncAt`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';

import { hashTokens, repoHashes } from './hash';
import { planSync, type SyncAction, type SyncNow, type SyncState } from './plan-sync';

export const SYNC_STATE_PATH = 'design/sync-state.json';

const syncStateSchema = z.object({
  canvasSlug: z.string(),
  canvasVersion: z.string().nullable(),
  designSystemSlug: z.string().nullable(),
  designSystemVersion: z.string().nullable(),
  tokensHash: z.string(),
  componentsHash: z.string(),
  lastSyncAt: z.string().nullable(),
}) satisfies z.ZodType<SyncState>;

export function readSyncState(root: string): SyncState {
  return syncStateSchema.parse(JSON.parse(readFileSync(join(root, SYNC_STATE_PATH), 'utf8')));
}

export interface CliArgs {
  canvasVersion: string;
  dsTokensHash: string | null;
  dsTokensFile: string | null;
  merged: boolean | null;
}

export function parseCliArgs(argv: string[]): CliArgs {
  const { values } = parseArgs({
    args: argv,
    options: {
      'canvas-version': { type: 'string' },
      'ds-tokens-hash': { type: 'string' },
      'ds-tokens-file': { type: 'string' },
      merged: { type: 'boolean' },
      'no-merged': { type: 'boolean' },
    },
  });
  const canvasVersion = values['canvas-version'];
  if (!canvasVersion)
    throw new Error('--canvas-version is required (the canvas version Claude read from claude.ai)');
  const merged = values.merged ? true : values['no-merged'] ? false : null;
  return {
    canvasVersion,
    dsTokensHash: values['ds-tokens-hash'] ?? null,
    dsTokensFile: values['ds-tokens-file'] ?? null,
    merged,
  };
}

/** True when HEAD has commits since the last sync (or there was none, or git cannot tell). */
export function commitsSince(root: string, lastSyncAt: string | null): boolean {
  if (lastSyncAt === null) return true;
  try {
    const committedAt = execFileSync('git', ['log', '-1', '--format=%cI', 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
    });
    return Date.parse(committedAt.trim()) > Date.parse(lastSyncAt);
  } catch {
    return true;
  }
}

export interface PlanOutput {
  actions: SyncAction[];
  now: SyncNow;
}

export function planFromRepo(root: string, args: CliArgs): PlanOutput {
  const state = readSyncState(root);
  const repo = repoHashes(root);
  const dsTokensHash = args.dsTokensFile
    ? hashTokens(readFileSync(resolve(root, args.dsTokensFile), 'utf8'))
    : args.dsTokensHash;
  const now: SyncNow = {
    canvasVersion: args.canvasVersion,
    designSystemTokensHash: dsTokensHash,
    repoTokensHash: repo.tokensHash,
    repoComponentsHash: repo.componentsHash,
    mergedSinceLastSync: args.merged ?? commitsSince(root, state.lastSyncAt),
  };
  return { actions: planSync(state, now), now };
}

const ROOT = resolve(import.meta.dirname, '../..');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = planFromRepo(ROOT, parseCliArgs(process.argv.slice(2)));
  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);
}
