/**
 * Git hooks run with GIT_DIR, GIT_INDEX_FILE and similar set to the real repository (always inside a
 * worktree). Tests that create throwaway repos inherit them and would commit to the real branch instead
 * (this happened once from the pre-push hook). Drop every GIT_* variable before any test runs.
 */
for (const key of Object.keys(process.env)) {
  if (key.startsWith('GIT_')) Reflect.deleteProperty(process.env, key);
}
