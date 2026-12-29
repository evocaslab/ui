#!/usr/bin/env bash
# What a CI job needs before `just q-check`: the Python environment and the locked web dependencies. The shared gate
# (evocaslab/.github actions/gate) runs `just ci-setup` when the recipe exists. The browser checks run in the pinned
# Playwright image (scripts/quality/pw-image.sh), so no browser is installed here.
set -euo pipefail
cd "$(dirname "$0")/../.."

mkdir -p "${HOME}/.local/bin"
corepack enable --install-directory "${HOME}/.local/bin" pnpm
uv sync --all-packages --all-groups
pnpm install --frozen-lockfile
