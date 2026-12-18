#!/usr/bin/env bash
# Run ommascan's static scan (public profile) over this repo and print one result line.
#
# Usage: scripts/quality/ommascan.sh [ommascan-args...]
#   Needs `ommascan` on PATH, or built under the HQ checkout (repos/evocaslab/ommascan/target/{release,debug}); the
#   rules directory is OMMASCAN_RULES (default: repos/evocaslab/ommascan/rules there). Never builds anything.
#   Result JSON goes to .quality/ommascan.json (gitignored); findings are fixed or recorded in docs/security.md.
# Exit: 0 clean, 1 findings, 2 no binary or rules. Linux and macOS (bash 3.2).
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
hq_root="${HQ_HOME:-${HOME}/dev/hq}"
ommascan="$(command -v ommascan || true)"
if [[ -z "${ommascan}" ]]; then
    for candidate in release debug; do
        path="${hq_root}/repos/evocaslab/ommascan/target/${candidate}/ommascan"
        if [[ -x "${path}" ]]; then
            ommascan="${path}"
            break
        fi
    done
fi
rules="${OMMASCAN_RULES:-${hq_root}/repos/evocaslab/ommascan/rules}"
if [[ -z "${ommascan}" || ! -d "${rules}" ]]; then
    echo "ommascan: no binary or rules; build it: cargo build --release -p ommascan (in evocaslab/ommascan)" >&2
    exit 2
fi

mkdir -p "${root}/.quality"
out="${root}/.quality/ommascan.json"
set +e
"${ommascan}" scan static "${root}" --rules "${rules}" --preset public --format result --fail-on critical "$@" >"${out}"
rc=$?
set -e
count="$(jq -r '.findings | length' "${out}")"
echo "ommascan: ${count} findings (exit ${rc}), result in .quality/ommascan.json"
[[ "${count}" == 0 ]]
