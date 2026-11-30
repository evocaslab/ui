---
id: B-261130-docs-only-pr-required-gate
status: todo
requested: 2026-11-30
request: R-2611301937-21db
area: tooling
priority: 20
size: s
---

# A docs-only pull request can never merge: the required `gate` check is skipped

The `main` ruleset requires the status check `gate`. `check.yml` has `paths-ignore: ["**.md", "docs/**"]` on
`pull_request`, so a PR that changes only Markdown or `docs/` never gets a `gate` run. Its merge state stays `BLOCKED`.
`hq repos-ship ui <branch>` then waits 1,800 s and fails with "required checks still pending" (seen twice on PR #5,
2026-11-30, a backlog-only branch). The only way through was a `workflow_dispatch` run by hand.

## Fix

Drop `paths-ignore` from the `pull_request` trigger. Instead, add a first step or job that detects a docs-only diff
(for example `git diff --name-only origin/main...HEAD` or `dorny/paths-filter` pinned by SHA). For docs-only diffs,
`gate` then passes after the quick checks (markdownlint, backlog check) instead of being skipped. The job name stays
`gate`, so the ruleset is unchanged.

## Done when

- A docs-only PR gets a green `gate` check within a few minutes and merges through `repos-ship`.
- A code PR still runs the full gate.
