#!/usr/bin/env bash
# Sync the project environment (prek is a dev dependency) and install the git hooks from .pre-commit-config.yaml.
# Usage: scripts/setup/setup-hooks.sh   (safe to rerun; --overwrite replaces hooks left by pre-commit)
# Needs uv. markdownlint (a hook) needs Node.js on PATH. Runs on Linux and macOS (bash 3.2).
set -euo pipefail

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
uv sync --all-packages --all-groups
uv run prek --version
uv run prek install --overwrite

# Merge driver for the generated files marked in .gitattributes: keep our side (`true` exits 0 and leaves %A as is).
# Landing regenerates them (`just git-regen`). Repo-local config; shared by all worktrees.
git config merge.generated-keep-ours.name "keep ours for generated files"
git config merge.generated-keep-ours.driver true
