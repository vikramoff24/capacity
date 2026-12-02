import { describe, expect, it } from 'vitest';

import { planSync, type SyncNow, type SyncState } from '../../scripts/design-sync/plan-sync';

const base: SyncState = {
  canvasSlug: 's',
  canvasVersion: 'v1',
  designSystemSlug: 'd',
  designSystemVersion: 'dv1',
  tokensHash: 'T1',
  componentsHash: 'C1',
  lastSyncAt: '2026-12-01T00:00:00Z',
};
const same: SyncNow = {
  canvasVersion: 'v1',
  designSystemTokensHash: 'T1',
  repoTokensHash: 'T1',
  repoComponentsHash: 'C1',
  mergedSinceLastSync: false,
};

describe('planSync', () => {
  it('does nothing when nothing changed', () => {
    expect(planSync(base, same)).toEqual([]);
  });

  it('republishes the Design System when the repo tokens change', () => {
    expect(planSync(base, { ...same, repoTokensHash: 'T2' })).toEqual([
      { kind: 'publish-design-system', reason: 'tokens' },
    ]);
  });

  it('republishes the Design System when the components change', () => {
    expect(planSync(base, { ...same, repoComponentsHash: 'C2' })).toEqual([
      { kind: 'publish-design-system', reason: 'components' },
    ]);
  });

  it('pulls tokens when only the canvas changed them', () => {
    expect(planSync(base, { ...same, designSystemTokensHash: 'T3' })).toEqual([
      { kind: 'pull-tokens-from-canvas' },
    ]);
  });

  it('reports a conflict when tokens changed on both sides', () => {
    expect(planSync(base, { ...same, repoTokensHash: 'T2', designSystemTokensHash: 'T3' })).toEqual([
      { kind: 'tokens-conflict' },
    ]);
  });

  it('implements canvas changes when the canvas version moved', () => {
    expect(planSync(base, { ...same, canvasVersion: 'v2' })).toEqual([
      { kind: 'implement-canvas-changes', fromVersion: 'v1', toVersion: 'v2' },
    ]);
  });

  it('publishes the as-built page after a merge', () => {
    expect(planSync(base, { ...same, mergedSinceLastSync: true })).toContainEqual({
      kind: 'publish-as-built',
    });
  });

  it('creates the Design System on the first run', () => {
    expect(planSync({ ...base, designSystemSlug: null }, same)).toContainEqual({
      kind: 'publish-design-system',
      reason: 'tokens',
    });
  });
});

describe('planSync edge cases', () => {
  const firstRun: SyncState = {
    ...base,
    canvasVersion: null,
    designSystemSlug: null,
    designSystemVersion: null,
    tokensHash: '',
    componentsHash: '',
    lastSyncAt: null,
  };

  it('plans the whole first sync, with null versions, in order', () => {
    expect(planSync(firstRun, { ...same, designSystemTokensHash: null })).toEqual([
      { kind: 'publish-design-system', reason: 'tokens' },
      { kind: 'implement-canvas-changes', fromVersion: null, toVersion: 'v1' },
      { kind: 'publish-as-built' },
    ]);
  });

  it('never pulls or reports a conflict before a Design System exists', () => {
    const actions = planSync(firstRun, { ...same, repoTokensHash: 'T2', designSystemTokensHash: 'T3' });
    expect(actions).toContainEqual({ kind: 'publish-design-system', reason: 'tokens' });
    expect(actions).not.toContainEqual({ kind: 'tokens-conflict' });
  });

  it('publishes once when tokens and components both changed', () => {
    expect(planSync(base, { ...same, repoTokensHash: 'T2', repoComponentsHash: 'C2' })).toEqual([
      { kind: 'publish-design-system', reason: 'tokens' },
    ]);
  });

  it('treats a Design System that cannot be read as unchanged', () => {
    expect(planSync(base, { ...same, designSystemTokensHash: null })).toEqual([]);
  });

  it('sees no conflict when both sides changed tokens to the same thing', () => {
    expect(planSync(base, { ...same, repoTokensHash: 'T2', designSystemTokensHash: 'T2' })).toEqual([]);
  });

  it('holds back a components publish while canvas tokens wait to be pulled', () => {
    expect(planSync(base, { ...same, designSystemTokensHash: 'T3', repoComponentsHash: 'C2' })).toEqual([
      { kind: 'pull-tokens-from-canvas' },
    ]);
  });

  it('holds back a components publish during a tokens conflict', () => {
    const now = { ...same, repoTokensHash: 'T2', designSystemTokensHash: 'T3', repoComponentsHash: 'C2' };
    expect(planSync(base, now)).toEqual([{ kind: 'tokens-conflict' }]);
  });

  it('orders several actions: Design System, canvas changes, then as built', () => {
    const now = { ...same, repoComponentsHash: 'C2', canvasVersion: 'v3', mergedSinceLastSync: true };
    expect(planSync(base, now)).toEqual([
      { kind: 'publish-design-system', reason: 'components' },
      { kind: 'implement-canvas-changes', fromVersion: 'v1', toVersion: 'v3' },
      { kind: 'publish-as-built' },
    ]);
  });

  it('orders a pull before the canvas changes', () => {
    const now = { ...same, designSystemTokensHash: 'T3', canvasVersion: 'v2' };
    expect(planSync(base, now)).toEqual([
      { kind: 'pull-tokens-from-canvas' },
      { kind: 'implement-canvas-changes', fromVersion: 'v1', toVersion: 'v2' },
    ]);
  });
});
