#!/usr/bin/env bash
# Stop hook: blocks the session from ending while work isn't reflected in docs/progress/status.md.
# Exit 2 = Claude must continue and act on the message on stderr. Exit 0 = OK to stop.
set -uo pipefail
input="$(cat)"
# Avoid loops: if Claude is already continuing because of this hook, let it stop.
if printf '%s' "$input" | grep -q '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then exit 0; fi
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}" || exit 0

code_paths='^(src/|scripts/|design-system/|drizzle/|tests/|design/tokens\.json)'
changed="$( { git diff --name-only HEAD; git ls-files --others --exclude-standard; } 2>/dev/null | sort -u)"

# 1) Uncommitted code changes but status.md untouched.
if printf '%s\n' "$changed" | grep -Eq "$code_paths" && ! printf '%s\n' "$changed" | grep -qx 'docs/progress/status.md'; then
  echo "Before stopping: update docs/progress/status.md (current task, exact next action, blockers) and append to docs/progress/session-log.md, then commit (see CLAUDE.md)." >&2
  exit 2
fi

# 2) Code committed after the last status update (skipped when status.md is already being updated).
if printf '%s\n' "$changed" | grep -qx 'docs/progress/status.md'; then exit 0; fi
last_status=$(git log -1 --format=%ct -- docs/progress/status.md 2>/dev/null || echo 0)
last_code=$(git log -1 --format=%ct -- src scripts design-system drizzle tests design/tokens.json 2>/dev/null || echo 0)
if [ "${last_code:-0}" -gt "${last_status:-0}" ]; then
  echo "Code was committed after the last status update. Update docs/progress/status.md and docs/progress/session-log.md, then commit, before stopping (see CLAUDE.md)." >&2
  exit 2
fi
exit 0
