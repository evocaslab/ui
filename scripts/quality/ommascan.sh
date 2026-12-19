#!/usr/bin/env bash
# Run ommascan's static scan (public profile) over this repo and print one result line.
#
# Usage: scripts/quality/ommascan.sh [ommascan-args...]
#   The binary is OMMASCAN_BIN, else `ommascan` on PATH. The rules directory is OMMASCAN_RULES (required).
#   Never builds anything.
#   Result JSON goes to .quality/ommascan.json (gitignored); findings are fixed or recorded in docs/security.md.
# Exit: 0 clean, 1 findings, 2 no binary or rules. Linux and macOS (bash 3.2).
set -euo pipefail

root="$(git rev-parse --show-toplevel)"
ommascan="${OMMASCAN_BIN:-}"
if [[ -z "${ommascan}" ]]; then
    ommascan="$(command -v ommascan || true)"
fi
rules="${OMMASCAN_RULES:-}"
if [[ -z "${ommascan}" || ! -x "${ommascan}" || -z "${rules}" || ! -d "${rules}" ]]; then
    echo "ommascan: no binary or rules; set OMMASCAN_BIN (or put ommascan on PATH) and OMMASCAN_RULES" >&2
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
