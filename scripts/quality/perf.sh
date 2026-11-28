#!/usr/bin/env bash
# Run the list performance measure (e2e/list-perf.perf.ts: the 10 000-row demo table) and print one result line.
#
# Usage: scripts/quality/perf.sh [playwright-args...]
#   Builds and serves the demo like `pnpm e2e`, scrolls the table and times a filter change in headless Chromium.
#   Not a gate stage: the numbers depend on the machine's load (the line carries the load average). The full output
#   goes to .quality/logs/perf.log (gitignored).
# Exit: the Playwright exit code (non-zero when a loose sanity bound fails or the run breaks). Linux and macOS (bash 3.2).
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
log="${root}/.quality/logs/perf.log"
mkdir -p "$(dirname "${log}")"
cd "${root}"
status=0
pnpm exec playwright test --config playwright.perf.config.ts "$@" >"${log}" 2>&1 || status=$?
line="$(grep -E '^PERF ' "${log}" | tail -n 1 || true)"
if [[ -n "${line}" ]]; then
    echo "${line}"
else
    echo "PERF no result line (exit ${status}); see ${log}"
fi
if [[ "${status}" -ne 0 ]]; then
    echo "FAIL exit ${status}; see ${log}"
fi
exit "${status}"
