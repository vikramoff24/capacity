/**
 * Decides what one design ↔ code sync run must do (plan Task 18). Pure: the design-sync skill gathers the
 * inputs (design/sync-state.json, the canvas version, the Design System's tokens, the repo hashes) and acts on
 * the returned actions in order.
 */

/** design/sync-state.json */
export interface SyncState {
  canvasSlug: string;
  /** Last canvas version implemented in code. */
  canvasVersion: string | null;
  /** Created on the first sync. */
  designSystemSlug: string | null;
  designSystemVersion: string | null;
  /** hashTokens(design/tokens.json) at the last publish. */
  tokensHash: string;
  /** hashFiles over src/components/** and design-system/** at the last publish. */
  componentsHash: string;
  lastSyncAt: string | null;
}

export interface SyncNow {
  canvasVersion: string;
  /** hashTokens of the Design System's tokens.json; null when there is none (or it cannot be read). */
  designSystemTokensHash: string | null;
  repoTokensHash: string;
  repoComponentsHash: string;
  mergedSinceLastSync: boolean;
}

export type SyncAction =
  | { kind: 'publish-design-system'; reason: 'tokens' | 'components' }
  | { kind: 'pull-tokens-from-canvas' }
  | { kind: 'implement-canvas-changes'; fromVersion: string | null; toVersion: string }
  | { kind: 'publish-as-built' }
  | { kind: 'tokens-conflict' };

type TokensAction = Extract<
  SyncAction,
  { kind: 'publish-design-system' | 'pull-tokens-from-canvas' | 'tokens-conflict' }
>;

/**
 * Tokens and components share one Design System, so at most one tokens/Design System action is planned.
 * A pull or a conflict holds back a components publish: publishing would overwrite the canvas's tokens with the
 * repo's before they were pulled or settled. The next run publishes the components once the tokens agree.
 */
function tokensAction(state: SyncState, now: SyncNow): TokensAction | null {
  if (state.designSystemSlug === null) return { kind: 'publish-design-system', reason: 'tokens' };

  const canvasHash = now.designSystemTokensHash;
  // Both sides already hold the same tokens (or both moved to the same tokens): nothing to reconcile.
  const sidesAgree = canvasHash === now.repoTokensHash;
  const repoChanged = !sidesAgree && now.repoTokensHash !== state.tokensHash;
  const canvasChanged = !sidesAgree && canvasHash !== null && canvasHash !== state.tokensHash;

  if (repoChanged && canvasChanged) return { kind: 'tokens-conflict' };
  if (canvasChanged) return { kind: 'pull-tokens-from-canvas' };
  if (repoChanged) return { kind: 'publish-design-system', reason: 'tokens' };
  if (now.repoComponentsHash !== state.componentsHash) {
    return { kind: 'publish-design-system', reason: 'components' };
  }
  return null;
}

/** Actions in the order the skill runs them: Design System, canvas changes, then the as-built page. */
export function planSync(state: SyncState, now: SyncNow): SyncAction[] {
  const actions: SyncAction[] = [];
  const tokens = tokensAction(state, now);
  if (tokens) actions.push(tokens);
  if (now.canvasVersion !== state.canvasVersion) {
    actions.push({
      kind: 'implement-canvas-changes',
      fromVersion: state.canvasVersion,
      toVersion: now.canvasVersion,
    });
  }
  if (now.mergedSinceLastSync || state.lastSyncAt === null) actions.push({ kind: 'publish-as-built' });
  return actions;
}
