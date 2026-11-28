#!/usr/bin/env bash
# Run bulwark's static scan (public profile) over this repo and print one result line.
#
# Usage: scripts/quality/bulwark.sh [bulwark-args...]
#   Needs `bulwark` on PATH, or built under the HQ checkout (repos/evocaslab/bulwark/target/{release,debug}); the
#   rules directory is BULWARK_RULES (default: repos/evocaslab/bulwark/rules there). Never builds anything.
#   Result JSON goes to .quality/bulwark.json (gitignored); findings are fixed or recorded in docs/security.md.
# Exit: 0 clean, 1 findings, 2 no binary or rules. Linux and macOS (bash 3.2).
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
hq_root="${HQ_HOME:-${HOME}/dev/hq}"
bulwark="$(command -v bulwark || true)"
if [[ -z "${bulwark}" ]]; then
    for candidate in release debug; do
        path="${hq_root}/repos/evocaslab/bulwark/target/${candidate}/bulwark"
        if [[ -x "${path}" ]]; then
            bulwark="${path}"
            break
        fi
    done
fi
rules="${BULWARK_RULES:-${hq_root}/repos/evocaslab/bulwark/rules}"
if [[ -z "${bulwark}" || ! -d "${rules}" ]]; then
    echo "bulwark: no binary or rules; build it: cargo build --release -p bulwark (in evocaslab/bulwark)" >&2
    exit 2
fi

mkdir -p "${root}/.quality"
out="${root}/.quality/bulwark.json"
set +e
"${bulwark}" scan static "${root}" --rules "${rules}" --preset public --format result --fail-on critical "$@" >"${out}"
rc=$?
set -e
count="$(jq -r '.findings | length' "${out}")"
echo "bulwark: ${count} findings (exit ${rc}), result in .quality/bulwark.json"
[[ "${count}" == 0 ]]
