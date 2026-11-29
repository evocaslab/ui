#!/usr/bin/env bash
# Exit 0 when the current tree has a gate pass: this repo's own record (scripts/quality/gate.sh passed), or else
# HQ's record of the same tree (`hq q-gate-cached`, the pass a `repos-ship` gate left, even from another machine).
# Usage: scripts/release/gate_passed.sh
# Without `hq` on PATH only the local record counts. Prints which record it used.
set -euo pipefail

[[ "${1:-}" == -h || "${1:-}" == --help ]] && {
    sed -n '2,5s/^# \{0,1\}//p' "${0}" >&2
    exit 2
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if "${here}/../quality/gate.sh" passed >/dev/null 2>&1; then
    echo "gate pass: local record"
    exit 0
fi
if command -v hq >/dev/null 2>&1; then
    log="$(mktemp)"
    trap 'rm -f "${log}"' EXIT
    if hq q-gate-cached "${log}" >/dev/null 2>&1 && grep -q '^EXIT=0$' "${log}"; then
        echo "gate pass: HQ record ($(sed -n 's/^CACHED=//p' "${log}"))"
        exit 0
    fi
fi
echo "no pass recorded for this tree (local or HQ) or uncommitted changes; run: just q-check" >&2
exit 1
