#!/usr/bin/env bash
# Regenerate the generated docs (docs/components*, examples.md) after a merge; commit them if moved.
# Usage: scripts/git/regen-generated.sh   (run it in the branch's worktree after merging origin/main, before the gate)
# The keep-ours merge driver (.gitattributes) leaves no conflict but can leave them stale; the tests fail on stale docs.
# Needs pnpm. Linux and macOS (bash 3.2).
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
UPDATE_EXAMPLES=1 pnpm exec vitest run tests/demo.test.ts tests/components.test.ts >/dev/null
generated=(docs/components.md docs/components.json docs/components.index.json docs/examples.md)
if git diff --quiet -- "${generated[@]}"; then
  echo "generated docs are current"
else
  git commit -m "chore: regenerate docs after merge" -- "${generated[@]}"
fi
