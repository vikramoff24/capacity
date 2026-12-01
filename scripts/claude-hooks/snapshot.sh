#!/usr/bin/env bash
# Writes docs/progress/auto-snapshot.md: a machine-made checkpoint of where work stands.
# Runs after every file edit or command (PostToolUse), before compaction (PreCompact) and at session end (SessionEnd),
# so even an abrupt end (usage limit, crash) leaves an up-to-date record. Never fails the session.
cd "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}" 2>/dev/null || exit 0
cat >/dev/null  # drain hook input
plan="$(ls docs/superpowers/plans/*.md 2>/dev/null | sort | tail -1)"
out="docs/progress/auto-snapshot.md"
{
  echo "# Automatic snapshot"
  echo
  echo "_Written by a hook, not by hand. Time: $(date '+%Y-%m-%d %H:%M:%S %Z'). Trigger: ${1:-edit}._"
  echo
  echo "- **Branch:** $(git branch --show-current 2>/dev/null) · **HEAD:** $(git log -1 --format='%h %s' 2>/dev/null)"
  if [ -n "$plan" ]; then
    task="$(awk '/^### Task/{t=$0} /^- \[ \]/{print t; exit}' "$plan")"
    step="$(grep -m1 "^- \\[ \\]" "$plan" | sed "s/^- \\[ \\] //" | cut -c1-160)"
    echo "- **Plan:** \`$plan\`"
    echo "- **First unfinished task:** ${task#\#\#\# }"
    echo "- **First unchecked step:** ${step}"
  fi
  echo
  echo "## Uncommitted changes"
  echo '```'
  git status --short 2>/dev/null | head -40
  echo '```'
  echo
  echo "## Diff summary"
  echo '```'
  git diff --stat HEAD 2>/dev/null | tail -25
  echo '```'
} > "$out.tmp" 2>/dev/null && mv "$out.tmp" "$out"
exit 0
