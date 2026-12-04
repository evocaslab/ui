---
id: B-261204-docs-only-pr-gate-never-reports
status: todo
requested: 2026-12-04
area: ci
priority: 12
size: s
outcome: a pull request that changes only docs or markdown reaches a passing `gate` check and can merge through `repos-ship-pr`
---

# Docs-only PRs never get the required `gate` check

`.github/workflows/check.yml` has `paths-ignore: ["**.md", "docs/**"]` on `pull_request`, but the ruleset
"main: gate required" requires the `gate` check. On a docs-only PR the workflow never starts, so the check stays
pending and the PR is `BLOCKED`. Seen on PR #20 (backlog files only): `repos-ship-pr` waited 1800 s and gave up.

## Done when

- A docs-only PR gets a `gate` result: drop `paths-ignore` from `pull_request` (keep it on `push`), or add a cheap
  job with the same name that passes when only docs changed.
- PR #20 merges without a ruleset bypass; no gate is weakened for code changes (it still runs the full gate there).
