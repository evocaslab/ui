#!/usr/bin/env bash
# Run by release.sh before it tags: refuse without a green full browser suite for this tree.
# Usage: scripts/release/pre-tag.sh <version>
# The landing gate runs only the smoke set (AGENTS.md "Dev flow"), so this is where the full suite blocks.
set -euo pipefail

cd "$(git rev-parse --show-toplevel)"
uv run --script scripts/quality/e2e.py passed
