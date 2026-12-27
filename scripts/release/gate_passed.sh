#!/usr/bin/env bash
# Exit 0 when the current tree has a gate pass: this repo's own record (scripts/quality/gate.sh passed), or else
# HQ's record of the same tree (`hq q-gate-cached`, the pass a `repos-ship` gate left, even from another machine), or
# else the hosted check of exactly this commit with a clean tree: its `checks` (just q-check), `e2e` and `gate` jobs
# all ran and passed; a skipped job (a docs-only commit), a pending one or no answer is no pass. Prints which it used.
# Usage: scripts/release/gate_passed.sh
set -euo pipefail

[[ "${1:-}" == -h || "${1:-}" == --help ]] && {
    sed -n '2,6s/^# \{0,1\}//p' "${0}" >&2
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
hosted_pass='[.check_runs[] | select(.app.slug == "github-actions" and (.name | test("^(checks|gate|e2e)( |$)")))]
    | (map(select(.conclusion != "success")) | length == 0)
    and (map(.name) | (index("checks") != null) and (index("gate") != null) and any(startswith("e2e")))'
if command -v gh >/dev/null 2>&1 && dirty="$(git status --porcelain)" && [[ -z "${dirty}" ]]; then
    sha="$(git rev-parse HEAD)"
    answer="$(gh api "repos/{owner}/{repo}/commits/${sha}/check-runs?per_page=100" -q "${hosted_pass}" 2>/dev/null)" || answer=""
    if [[ "${answer}" == true ]]; then
        echo "gate pass: hosted check of ${sha}"
        exit 0
    fi
fi
echo "no pass recorded for this tree (local, HQ or hosted) or uncommitted changes; run: just q-check" >&2
exit 1
