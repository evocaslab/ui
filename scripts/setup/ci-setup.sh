#!/usr/bin/env bash
# What a CI job needs before `just q-check`: the Python environment and the locked web dependencies. The shared gate
# (evocaslab/.github actions/gate) runs `just ci-setup` when the recipe exists. The browser checks run in the pinned
# Playwright image (scripts/quality/pw-image.sh), but the warm-up (e2e/warm-up.ts) launches a browser on the host, so
# Chromium is installed too. HOST says where the job runs: only a github-hosted runner can install its system libraries.
set -euo pipefail
cd "$(dirname "$0")/../.."

mkdir -p "${HOME}/.local/bin"
corepack enable --install-directory "${HOME}/.local/bin" pnpm
uv sync --all-packages --all-groups
pnpm install --frozen-lockfile
if [[ "${HOST:-}" == github-hosted ]]; then
    pnpm exec playwright install --with-deps chromium
else
    pnpm exec playwright install chromium
fi
