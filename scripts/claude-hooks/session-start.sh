#!/usr/bin/env bash
# Prints the project memory into every new Claude Code session (SessionStart hook).
set -euo pipefail
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}"

echo "=== PROJECT MEMORY: read this before doing anything (see CLAUDE.md) ==="
echo
echo "--- docs/progress/status.md ---"
cat docs/progress/status.md
echo
if [ -f docs/progress/auto-snapshot.md ]; then
  echo "--- last automatic snapshot (newer than status.md if the last session ended abruptly or was compacted) ---"
  cat docs/progress/auto-snapshot.md
  echo
fi
echo "--- last session (docs/progress/session-log.md) ---"
awk '/^## /{entry=""} {entry=entry $0 "\n"} END{printf "%s", entry}' docs/progress/session-log.md
echo
echo "--- decisions so far (docs/progress/decisions.md, newest 15) ---"
grep '^| 20' docs/progress/decisions.md | tail -15 | cut -d'|' -f2,3 | sed 's/^ *//'
echo
echo "--- git ---"
git log --oneline -8
echo
git status --short | head -20
echo
echo "--- design references (read before any UI work) ---"
echo "Canvas: https://claude.ai/artifact/WrwMfgafMcHtkSLKuync8e (copy: design/canvas/)"
echo "Reference: design/reference/visual-and-motion-spec.md, design/reference/frames/, design/reference/bento-dashboard-reference.mp4"
echo "Tokens: design/tokens.json"
echo
echo "=== END PROJECT MEMORY ==="
echo "If the snapshot shows work not reflected in status.md, the previous session was cut short: reconcile status.md with the snapshot and git before continuing."
