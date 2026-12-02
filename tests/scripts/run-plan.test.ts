import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

import { hashTokens, repoHashes } from '../../scripts/design-sync/hash';
import type { SyncState } from '../../scripts/design-sync/plan-sync';
import { commitsSince, parseCliArgs, planFromRepo, readSyncState } from '../../scripts/design-sync/run-plan';

const TOKENS = '{"color":{"brand":{"light":"#F2B824","dark":"#F2B824"}}}';
let root: string;

const write = (path: string, content: string): void => {
  const full = join(root, path);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, content);
};

const writeState = (state: SyncState): void => write('design/sync-state.json', JSON.stringify(state));

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'run-plan-'));
  write('design/tokens.json', TOKENS);
  write('src/components/ring.tsx', 'ring');
  write('design-system/index.ts', 'index');
});

describe('parseCliArgs', () => {
  it('reads the canvas version, the Design System tokens and the merged flag', () => {
    expect(parseCliArgs(['--canvas-version', '7', '--ds-tokens-hash', 'abc', '--merged'])).toEqual({
      canvasVersion: '7',
      dsTokensHash: 'abc',
      dsTokensFile: null,
      merged: true,
    });
    expect(parseCliArgs(['--canvas-version', '7', '--no-merged']).merged).toBe(false);
    expect(parseCliArgs(['--canvas-version', '7']).merged).toBeNull();
  });

  it('requires the canvas version', () => {
    expect(() => parseCliArgs([])).toThrow(/--canvas-version/);
  });
});

describe('planFromRepo', () => {
  it('plans the first sync from the committed initial state', () => {
    const hashes = repoHashes(root);
    writeState({
      canvasSlug: 's',
      canvasVersion: null,
      designSystemSlug: null,
      designSystemVersion: null,
      ...hashes,
      lastSyncAt: null,
    });
    const { actions, now } = planFromRepo(root, parseCliArgs(['--canvas-version', '3']));
    expect(now.mergedSinceLastSync).toBe(true);
    expect(actions.map((action) => action.kind)).toEqual([
      'publish-design-system',
      'implement-canvas-changes',
      'publish-as-built',
    ]);
  });

  it('hashes the Design System tokens file like the repo tokens', () => {
    const hashes = repoHashes(root);
    writeState({
      canvasSlug: 's',
      canvasVersion: '3',
      designSystemSlug: 'd',
      designSystemVersion: '1',
      ...hashes,
      lastSyncAt: '2026-12-01T00:00:00Z',
    });
    write('ds-tokens.json', JSON.stringify(JSON.parse(TOKENS), null, 2));
    const args = parseCliArgs(['--canvas-version', '3', '--ds-tokens-file', 'ds-tokens.json', '--no-merged']);
    const { actions, now } = planFromRepo(root, args);
    expect(now.designSystemTokensHash).toBe(hashTokens(TOKENS));
    expect(actions).toEqual([]);
  });

  it('rejects a malformed state file', () => {
    write('design/sync-state.json', '{"canvasSlug": 1}');
    expect(() => readSyncState(root)).toThrow();
  });
});

describe('commitsSince', () => {
  it('is true before the first sync', () => {
    expect(commitsSince(root, null)).toBe(true);
  });

  it('is true when git cannot tell', () => {
    expect(commitsSince(join(root, 'missing'), '2026-12-01T00:00:00Z')).toBe(true);
  });

  it('is false when nothing was committed since a sync in the future', () => {
    expect(commitsSince(process.cwd(), '2999-01-01T00:00:00Z')).toBe(false);
  });

  it('is true when HEAD was committed after the last sync', () => {
    expect(commitsSince(process.cwd(), '2000-01-01T00:00:00Z')).toBe(true);
  });
});

describe('the committed design/sync-state.json', () => {
  it('is a valid sync state for the canvas', () => {
    expect(readSyncState(process.cwd()).canvasSlug).toBe('f1d1f6d2-4799-422c-badf-147a9784f1af');
  });
});
