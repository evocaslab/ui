# ci/self-hosted-runner

- `check` and `release` jobs take their runner from the repository variable `RUNNER` (a JSON label list, e.g.
  `["self-hosted","hq-ci"]` for HQ's ephemeral private runners), else GitHub-hosted `ubuntu-latest` (HQ
  `practices/github-actions-runners.md`, rule 6). Saves hosted Actions minutes (HQ `B-261123-github-self-hosted-runners`,
  R-2611251145-a1c9).
- `check` skips docs-only changes (`**.md`, `docs/**`), can be started by hand (`workflow_dispatch`), and installs
  Playwright's system libraries (`--with-deps`, needs sudo) only on hosted runners.
