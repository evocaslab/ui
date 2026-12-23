# Instructions for AI agents

Keep `ARCHITECTURE.md` current: a change that adds or removes a container, store, external system or state updates it
and its "Reviewed against the code on" date in the same commit.

Keep this project simple, readable and easy to extend. Prefer the smallest change that solves
the task; do not refactor outside its scope unless asked.

General practices (Python style, typing, data, errors and logging, CLI/GUI, tests, subagents)
live in HQ: [evocaslab/hq `practices/`](https://github.com/evocaslab/hq/tree/main/practices).
This file holds only what is specific to this repo; it wins where the two differ.

- **Needs**: `needs.yaml` states what the repo needs per context (tools, packages, services, display, env names,
  network); add a new need in the same commit that introduces it, then `needs lint` and `render` (the README
  table between the markers is generated). Never copy a pinned version into it. `needs` is an installed app (`evocaslab-needs`, pinned where the hooks call it). Details: HQ
  [needs-by-context](https://github.com/evocaslab/hq/blob/main/practices/needs-by-context.md).
- To find HQ practices or backlog items, call the `hq` MCP tools first (`practices_for`, `practices_get`,
  `practices_search`, `backlog_list`, `backlog_get`; load them with ToolSearch `hq`); fall back to the HQ checkout's
  files and `just` when the server is not connected.
  [Reasoning](https://github.com/evocaslab/hq/blob/main/practices/agent-instructions.md#use-the-mcp-for-practices-and-tasks).
- The README is the front door: it starts with how to run the repo and is updated in the same commit as any change to a command, recipe, config key, check or layout; run its Quick start once before landing ([HQ docs-match-code](https://github.com/evocaslab/hq/blob/main/practices/docs-match-code.md#the-readme-is-the-front-door)).

## Dev flow

Repo kind: **library** (a Vue package consumed by tag `vX.Y.Z`). Flow: [HQ dev-flow](https://github.com/evocaslab/hq/blob/main/practices/dev-flow.md),
tiers: [HQ gate-tiers](https://github.com/evocaslab/hq/blob/main/practices/gate-tiers.md);
the model is `docs/architecture/dev-flow` (Atlas; `atlas check docs/architecture/dev-flow --repo-root .`).

| Tier | Where | What runs |
| --- | --- | --- |
| T0 commit | `prek` hooks (`.pre-commit-config.yaml`) | seconds only: fixers, lint, secrets, changelog-tags |
| T1 push | `just q-check` before hand-back (types and Vitest are also pre-push hooks) | types, Vitest, browser smoke + mapped specs, audit, script checks |
| T2 landing | `check.yml` on a pull request, required check `gate` | `scope` + `checks` (`GATE_SKIP_E2E=1`) + `smoke` (smoke + mapped specs); no full suite |
| T3 main | `check.yml` on push to main | `checks` + the full suite in 8 Playwright `e2e` legs |
| T4 nightly | `nightly.yml` `schedule` (01:17 UTC), which calls `check.yml` | the same full suite on main |
| Release | `just release <version>` (`scripts/release/pre-tag.sh`) | refuses without a green full suite for the exact commit |

- Browser tests by tier live in `scripts/quality/e2e.py`: the named smoke journeys (`SMOKE`, 5 to 10), the changed-path
  map (`PATH_MAP`) and the suites that open every demo page (`SLOW`, never picked by a path). A new spec gets a place
  in one of them or a line in the map (`tests/test_e2e_tiers.py` fails otherwise). `just q-e2e` runs the landing set,
  `just q-e2e-full` the whole suite.
- The browser is the pinned image in `e2e/playwright-image.env` (digest, version = `@playwright/test`), here through
  `scripts/quality/pw-image.sh` (Docker; `UI_E2E_BROWSER=host` skips it) and in CI as the job container. Screenshot
  baselines are made only there: `just q-shots` checks every screenshot spec, `just q-shots --update-snapshots`
  regenerates them (some specs only: `scripts/quality/pw-image.sh pnpm exec playwright test <specs>
  --update-snapshots`), never with a host browser. Bump version, digest and `check.yml` together
  (`tests/playwrightImage.test.ts` checks them).
- The full suite does not block a landing; it blocks the release. The release accepts a `just q-e2e-full` record of the
  same tree, or a `check.yml` run of the same commit with every `e2e` leg green. No record is not a pass; for a commit
  CI skipped (docs only, or a cancelled run) start one with `gh workflow run check.yml --ref main`.
- `just q-e2e-full` waits for HQ's machine-wide heavy lock (`hq machine-heavy`) where `hq` is installed, so parallel
  sessions run one full suite at a time.
- `pages.yml` and `release.yml` each have a `record` job (`e2e.py passed --wait`): the site is deployed and the tarball
  built only when check.yml's `e2e` legs of that commit are green (for the site, a docs-only commit takes its parent's).
  A local record does not count there.
- A red `e2e` on main is fixed forward before the next feature landing.
- Deviation from gate-tiers: a changed path that the map does not know adds no spec at the landing (smoke only), because
  main, the nightly run and the release run everything. One exception: `SHOT_MAP` runs the `visual` shots of the
  changelog, home and getting-started pages when `CHANGELOG.md` or `package.json` change, since they show release data.

- Environments: none deployed except the docs site (`pages.yml`, on push to main). Promotion is by tag: `just release <version>`
  (`scripts/release/release.sh`: clean green main, CHANGELOG section, green full browser suite, annotated `vX.Y.Z`),
  then `release.yml` builds the tarball, checksums and provenance. The release smoke is the tarball build and
  `tests/staticBuild.test.ts`. A tag released on a local record alone stops at `release.yml`'s `record` job: run
  `gh workflow run check.yml --ref <tag>`, then re-run the failed jobs.
- Changelog: every user-visible change adds its entry under `## [Unreleased]` in the same commit; the release
  section is cut from it, and `changelog-tags` fails when a released section drifts. Internal-only changes are not listed.
- DAST: none ([HQ security-tooling](https://github.com/evocaslab/hq/blob/main/practices/security-tooling.md#dast-which-tool-which-stage)).
  The docs site is static: no server code, input or login. A passive `ommascan scan web` of the built demo
  (2026-12-10) reported only missing response headers (CSP, Referrer-Policy, clickjacking); GitHub Pages sets none, so
  the site build carries a meta CSP and referrer policy (`demo/vite.config.ts`) and framing stays unrestricted.
  Reopen at the first runtime endpoint or input, or when the host can set headers.
- A refusal at commit or landing is fixed at its cause on the branch, then run again. Never `--no-verify` or `SKIP=`,
  never a hand-written push to main; a weakened gate needs a `Gate-change:` line.
- WIP is committed and pushed to the work branch too. An unlanded or WIP branch merges `origin/main` first, then
  continues, and lands only by the dev flow.

## Read when

| Task | Read |
| --- | --- |
| Branching, landing | "Git flow" below; [HQ git-worktrees-and-autoland](https://github.com/evocaslab/hq/blob/main/practices/git-worktrees-and-autoland.md) |
| Checks, the gate | [HQ quality-gate](https://github.com/evocaslab/hq/blob/main/practices/quality-gate.md), [lint-strictness](https://github.com/evocaslab/hq/blob/main/practices/lint-strictness.md) |
| Writing Python, tests | [HQ python-style](https://github.com/evocaslab/hq/blob/main/practices/python-style.md), [testing](https://github.com/evocaslab/hq/blob/main/practices/testing.md) |
| Tests that touch a library | Test your use of a library, not the library: HQ `practices/testing.md`, section "Test your use of a library, not the library" (no link: this repo is public) |
| Dependencies, `just` recipes, scripts | [HQ tooling-and-deps](https://github.com/evocaslab/hq/blob/main/practices/tooling-and-deps.md), [just-task-runner](https://github.com/evocaslab/hq/blob/main/practices/just-task-runner.md) |
| Architecture page, diagrams | `ARCHITECTURE.md`; [HQ architecture-diagrams](https://github.com/evocaslab/hq/blob/main/practices/architecture-diagrams.md) |
| Backlog, chores, changelog, decisions | [docs/README.md](docs/README.md) (`just docs-backlog`) |
| Delegating to subagents or the local model | [docs/agents/subagents.md](docs/agents/subagents.md) |
| Long unattended sessions (`/autopilot`) | [HQ autonomous-sessions](https://github.com/evocaslab/hq/blob/main/practices/autonomous-sessions.md) |
| Running a service: health, logs, incidents, data, releases | "Operations" below |
| Setting up a machine | `just setup-all`; [HQ dev-environment](https://github.com/evocaslab/hq/blob/main/practices/dev-environment.md) |

## Workflow

1. Never edit on `main`: work in a branch inside a worktree (below). Read-only questions need no branch.
2. Read the relevant code and tests before editing.
3. Make the narrowest change, with tests for changed behavior. Test your use of a library, not the library
   (the HQ testing practice, section of that name).
4. Track work in files: every request not finished in the same session, and every follow-up you leave for
   later, becomes `docs/backlog/B-YYMMDD-<slug>.md` at once; delete the file in the commit that finishes it
   (no `done` status). `just docs-backlog` before picking work; `just docs-backlog-check` validates.
   Questions for the maintainer are `maintainer-question` GitHub issues, asked with `just docs-questions-ask`
   (`scripts/docs/questions.sh`); do not stop for them (take the safe, reversible option meanwhile and say so in
   the question). Rules: [HQ maintainer-questions](https://github.com/evocaslab/hq/blob/main/practices/maintainer-questions.md).
   A step only the maintainer can do (deploy, publish, login) is a `manual-action` issue
   (`just docs-actions-add`, list with `just docs-actions`), never only a line in chat.
5. `just q-fast` while editing; `just q-check` (the landing gate) before calling it done.
6. Land (below) and report what landed and which checks ran.

## Code rules

- Checks run in their strictest mode (ruff `ALL`, basedpyright `all` + `failOnWarnings`, pytest strict options and
  `filterwarnings = ["error"]`, shellcheck `enable=all`). Fix, don't silence: fix the code, then make the types
  stricter, then restructure; only then suppress one line with a rule code and a reason, or turn a rule off in config
  with a commented reason. Never a bare `# noqa` or `# type: ignore`, a `cast`, a skipped test, a lowered threshold,
  `continue-on-error` or `|| true` on a check. Details:
  [HQ lint-strictness](https://github.com/evocaslab/hq/blob/main/practices/lint-strictness.md).
- This repo is public: never name a private consumer app in a file, branch name, commit message or PR text (write "a
  consumer app"); a work item that needs the name lives in HQ's backlog. The `private-names` hooks
  (`scripts/quality/check_private_names.py`) check it against a local list that is never committed; without the list
  (CI) they check nothing. A hit is reworded, never skipped.
- Dependencies resolve with a 7-day cooldown (`[tool.uv] exclude-newer = "7 days"`); an urgent fix gets
  `exclude-newer-package` after reading its advisory. Never commit a secret: the gitleaks hook stops it, a real hit
  is rotated. Details: [HQ supply-chain-security](https://github.com/evocaslab/hq/blob/main/practices/supply-chain-security.md).
- Change repo files with the Edit and Write tools, never `cat >`, `sed -i` or a heredoc through Bash: the command guard
  denies them and every denial costs a turn. For a change in many files, Write a script and run it. Reasons:
  [practices/agent-instructions.md](https://github.com/evocaslab/hq/blob/main/practices/agent-instructions.md).
- Accessibility: `eslint-plugin-vuejs-accessibility` (`flat/recommended`, errors) runs in the gate and every component
  test mount runs axe, with a canary that must fail (`tests/a11yCanary.test.ts`); fix findings in the component, never
  by switching a rule off without a commented reason
  ([HQ accessibility](https://github.com/evocaslab/hq/blob/main/practices/accessibility.md)).
- Conformance: edit-rule-present
- Conformance: dev-flow
- Conformance: zones-tiers

## Slow tests

Every full run prints the slowest tests: pytest `--durations=10 --durations-min=1.0` (in `pyproject.toml`) and Vitest
`slowTestThreshold: 300` (in `vitest.config.ts`, a slower test shows its time). Do not raise them to hide a slow test;
fix the test or file a backlog item.
[HQ continuous-improvement](https://github.com/evocaslab/hq/blob/main/practices/continuous-improvement.md#tests-as-a-measured-system).

## Gate integrity

- Never weaken a gate to get green: no skipped, `xfail`ed or deleted tests, removed assertions, raised timeouts,
  `--no-verify`, or bare suppressions, unless the commit carries a `Gate-change: <reason>` line.
  [HQ review-lenses](https://github.com/evocaslab/hq/blob/main/practices/review-lenses.md#gate-integrity).
- Run `just q-integrity` on the branch before landing.
- The command guard hook (blocks `rm -rf ~`, force-push to main, `--no-verify`) is user-level in `~/.claude`; nothing
  to do per repo. [HQ agent-security](https://github.com/evocaslab/hq/blob/main/practices/agent-security.md#command-guard).

## Commands

- `just`: list every recipe.
- `just q-fast`: fixers, ruff checks, `ty` on changed files.
- `hq q-gate-bg [log]` (start it with `run_in_background`) and `hq q-gate-result [log]`, run from this repo: the gate
  with a final `EXIT=<code>` line and a one-line `PASS` / `FAIL <hooks>` / `RUNNING`; use them, not hand-built chains
  ([HQ prepared-commands](https://github.com/evocaslab/hq/blob/main/practices/prepared-commands.md)).
- `just q-check`: landing gate (fixers, ruff, type hatches, basedpyright, vue-tsc, ESLint, Vitest, browser smoke and
  mapped specs, audit, pytest with coverage); logs in `.quality/logs/`; on a clean tree it records a pass that
  `just q-passed` checks.
- `just q-e2e` / `just q-e2e-full`: the browser smoke set, or the whole suite with its record (see "Dev flow").
- `just q-type-hatches` (a gate stage, `scripts/quality/check_type_hatches.py`): fails on a `cast`,
  `# type: ignore` or `# pyright: ignore` without a reason comment on its line or just above.
- `just q-architecture` (a gate stage, `scripts/docs/check_architecture.py`): `ARCHITECTURE.md` has its review date,
  `accTitle`/`accDescr` on every diagram and only the palette's colours.
- `just q-changelog-tags` (prek hook `changelog-tags`, `scripts/release/check_changelog_tags.py`): every released
  `## [X.Y.Z]` section of `CHANGELOG.md` equals the same section at tag `vX.Y.Z`; a new entry goes under Unreleased.
- `just q-lint`: ruff with unsafe fixes, then the type-hatch check; review `git diff` after it.
- `just q-integrity`: flag a branch diff that weakens a gate unless a commit has a `Gate-change:` line.
- `just q-secrets`: gitleaks over the whole history (the commit hook scans staged changes); a real hit is
  rotated, never allowlisted.
- `just git-cleanup`: delete agent branches already merged into `origin/main`.
- `just setup-all`: set up a machine (just + completion, uv environment + git hooks, repo shortcut), then
  `just setup-check` (read-only report). `just setup-upgrade`: uv, uv tools, hook revisions.
- `just docs-backlog` (`--status <s>`): open backlog items by status.
- `just docs-questions` (`--answered`): open maintainer questions (GitHub issues); `just docs-questions-ask`
  asks one; `scripts/docs/questions.sh wait [minutes]` blocks until one gets an answer (only when nothing else is
  pickable).
- `just docs-chores`: recurring chores with the last run (`Chore: <id>` commit trailer) and whether they are due.
- markdownlint (a prek hook) needs Node.js on PATH.

Opt in later, once the suite takes minutes or there is browser e2e (not shipped here, the reasoning is in
[HQ quality-gate](https://github.com/evocaslab/hq/blob/main/practices/quality-gate.md)): a heavy-check lock so
parallel agent sessions run one full suite per machine (`heavy-lock.sh`, `q-lock`, `GATE_PRIORITY=land` for a
landing run). Tests that pass on retry are in `docs/FLAKY_TESTS.md` (HQ practice "testing", FLAKY_TESTS doc);
Playwright retries once, and `scripts/quality/e2e.py` holds the quarantine lane.

## Git flow

```bash
git fetch origin
git worktree add -b <type>/<short-name> .worktrees/<short-name> origin/main
```

- Commits are Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`).
- Branches: `feat/…`, `fix/…`, `chore/…`, `docs/…`. Worktrees stay in `.worktrees/` (gitignored).
- Push every commit right away; work in progress goes to the work branch only. Never leave `main` ahead of
  `origin/main`.
- Generated files (`docs/components.md`, `docs/examples.md`) are marked in `.gitattributes` with a keep-ours merge
  driver that `just setup-hooks` installs, so a merge never conflicts on them; after merging `origin/main` run
  `just git-regen` (regenerates, commits if they moved). Never hand-resolve them; the component tests fail when stale
  ([HQ generated-files](https://github.com/evocaslab/hq/blob/main/practices/generated-files.md)).
- `CHANGELOG.md` merges with `merge=union` (`.gitattributes`): parallel `[Unreleased]` entries no longer conflict.
  After merging main, check your entry is still under `## [Unreleased]` and its subsection; `changelog-tags` fails
  when it slid into a released section (`tests/test_changelog_union.py` records the trial;
  [HQ agent-landing](https://github.com/evocaslab/hq/blob/main/practices/agent-landing.md)).
- Land when the gate is green, through a pull request (`main` requires the `gate` check): HQ's
  `just repos-ship-pr evocaslab/ui <branch>` or `just repos-ship` from the HQ checkout, then `just repos-finish`.
- Do not land, and ask instead, when the user wants to review first or asked for a PR, the gate
  fails, a merge conflict was not trivial, or the change is hard to undo (data, secrets, CI, deploy).

## Layout

- uv workspace: the root `pyproject.toml` holds only shared tooling; installable members live in
  `packages/<name>/` (src layout, a `py.typed` marker, tests in `packages/<name>/tests/`); tests of the
  repo scripts (`scripts/`) live in `tests/`.
- `justfile` imports one module per area from `just/<module>.just`; recipes are `<prefix>-<action>`
  with a one-line comment above. Longer shell goes to `scripts/<module>/`.

| Prefix | Group | Module | Area |
| --- | --- | --- | --- |
| `q-` | `quality` | `quality.just` | lint, types, tests, the gate |
| `git-` | `git` | `git.just` | branch and worktree housekeeping |
| `docs-` | `docs` | `docs.just` | backlog listing and check, maintainer questions |
| `setup-` | `setup` | `setup.just` | machine setup, check, upgrade, uv pins |
| `cc-` | `claude` | `claude.just` | Claude Code sessions in tmux, Remote Control autostart |
| `release-` | `release` | `release.just` | release checks before tagging |

A new area gets a new module, prefix and group, an `import` in `justfile`, and a row here. Scripts are
bash 3.2 compatible (`set -euo pipefail`, usage header, executable bit); Python helpers are uv scripts
(`#!/usr/bin/env -S uv run --script`, PEP 723), never bare `python3`.

## Operations

Rules for a repo that runs a service or keeps data; mark a rule "n/a" in the repo's own file when it does not
apply yet. Start from the stubs `docs/runbook.md` and `docs/incidents/`.

- Observability and incidents ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/observability-and-incidents.md)),
  once a service runs unattended: liveness and readiness routes, structured logs without secrets, an external check
  that tells the maintainer; keep `docs/runbook.md` current in the same branch as any change to a failure mode;
  after an incident write `docs/incidents/I-YYMMDD-<slug>.md` and turn each follow-up into a backlog item.
- Backup and restore ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/backup-and-restore.md)), once
  the repo keeps data: inventory, RPO and RTO in the runbook; a scheduled, verified backup with a copy off the host
  (SQLite: online backup API, never `cp` a live database); a restore drill before the repo counts as done and then
  quarterly (a row in `docs/CHORES.md`).
- Releases and versions ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/releases-and-versions.md)):
  cut from a green `main` by a recipe, never by hand; `just release-check` (`scripts/release/check.sh`) fails when
  the tag differs from the pyproject version, the tree is dirty or the tag exists (point it at the released
  package's pyproject); SemVer for packages; release notes from `docs/changelog/`; publishing and promoting to
  production are the maintainer's steps; a service keeps the previous release and pre-migration backup for rollback.

## Library

This repo is a shared Vue package (variant `vue-package` of the template; rules:
[HQ shared-libraries](https://github.com/evocaslab/hq/blob/main/practices/shared-libraries.md)). Where it differs
from the text above, this section wins.

- The uv/Python part (`scripts/`, `tests/` of the scripts) is repo tooling only; the code is `src/` with Vitest
  tests in `tests/`.
- Docs of the components: `docs/components.md` (catalog: props, events, slots, keyboard and a11y notes) and
  `docs/examples.md` (snippets) are generated by `just demo-docs` from the components, `demo/registry.ts` and
  `demo/examples/`; never edit them by hand. A new or changed prop, event or slot needs `just demo-docs` in the same
  commit (`tests/components.test.ts` and `tests/demo.test.ts` fail when they are stale). A new runtime export of
  `src/index.ts` (a function too, not only a component) also needs its name in both lists of `demo/registry.ts`, or
  `tests/demo.test.ts` ("a page for every runtime export") fails. Write the purpose of a
  component in the doc comment at the top of its `<script setup>`: the catalog prints it.
- UI direction and do/don't rules are in [DESIGN.md](DESIGN.md): read it before UI edits. Stranger agents use the
  public skill `skills/ui/SKILL.md` (no scripts, no fetch; name = folder); `package.json` `files` ships `docs/components.md`,
  `docs/examples.md`, `docs/ux-checklist.md` (DESIGN.md links it), `skills` and `DESIGN.md` ([HQ use-with-ai](https://github.com/evocaslab/hq/blob/main/practices/use-with-ai-for-public-tools.md)).
- Every exported component is required to have a rationale record `src/<Component>.why.md` (schema `docs/why.schema.json`; shown as "Why" in
  `docs/components.md` by `just demo-docs` and on the docs site, both from `demo/why.ts`; body = paragraphs only);
  `tests/whyRecords.test.ts` fails a component without one.
- Public API = what `src/index.ts` exports. `vue` and `vuetify` stay `peerDependencies`; never add them to
  `dependencies`.
- Every component has Vitest tests including an axe check and its keyboard and focus behavior; these are the built-in
  practice tests. Changing one is a behavior change for all consumers: CHANGELOG entry.
- A breaking change is a major version (minor while `0.x`) with a **Migration** line in `CHANGELOG.md`.
- Releases: only `just release <version>` from a green `main` (tag = `package.json` version, CHANGELOG section).
  Tags are never moved or deleted; a bad release is superseded by the next patch.
- Dependencies resolve with a 7-day cooldown (`pnpm-workspace.yaml`); commit `pnpm-lock.yaml`.

## Refactoring, TDD, boundaries

Short binding versions of three HQ practices.

- **Refactoring** ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/refactoring-and-smells.md)): a
  `refactor:` commit changes structure only, one technique per step; write a characterization test first and leave
  the existing tests untouched. A real smell is a backlog item, not a drive-by edit.
- **TDD** ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/tdd.md)): a new component's backlog item lists
  its Done-when lines and a test list before code; one component test per Done-when line, the hand-back maps line to test.
- **Boundaries** ([HQ page](https://github.com/evocaslab/hq/blob/main/practices/service-boundaries.md)): what `ui` owns
  vs the apps is in [docs/boundaries.md](docs/boundaries.md); a need only one app has stays in that app.

## Component notes

- Where a command guard refuses local test and browser runs (this repo's heavy checks run on hosted CI), get new
  screenshot baselines from CI: push the branch, `gh workflow run check.yml --ref <branch>`, `gh run download <run>
  -n test-results-rest-<n>` and copy each `*-actual.png` to `e2e/visual.spec.ts-snapshots/<name>-linux.png`. Look at
  the pictures before committing them.
- After a change to `demo/src/DemoPage.vue`, run `e2e/shell-matrix.spec.ts` and `e2e/pins-phone.spec.ts` (through
  `scripts/quality/pw-image.sh`): their element shots sit on the demo page. They pin the font (`e2e/visual.css`) and
  snap the element to a whole pixel (`snapToWholePixel`), so extra content above it should not move them.
- A test that runs `git` in a temp dir must first drop every `GIT_*` variable from `process.env` (see
  `tests/viteBuildInfo.test.ts`): hooks run vitest with `GIT_DIR` set, and `git init` would then rewrite the real
  repository's config (`core.bare=true` broke every worktree once).

- Class prefix `ui-collapsible`; the CSS (`src/collapsible.css`) is imported by the component, so consumers get it
  with the `.vue` file and need no extra import. The reduced-motion rule and the 44 px trigger are asserted by
  reading that file in `tests/collapsible.test.ts` (Vitest's CSS handling returns empty for `?raw`, and
  `import.meta.url` is not a `file:` URL in tests: use `readFileSync(resolve(process.cwd(), …))`).
- The demo app (`demo/src/App.vue`) styles the examples' own plain buttons and skips every button with a `ui-` class; a
  plain button in a library row goes in that rule's `:not(:where(…))` list. An example spaces its own blocks and
  `ui-btn` buttons (flex or grid `gap`). A layout bug seen only on a demo page may come from there: read the computed
  styles in Playwright before changing the library CSS (B-261126-list-toolbar-find-align).
- New CSS can trip a ratchet test elsewhere (`tests/radiusLiterals.test.ts` counts literal `border-radius` lengths; use
  `var(--ui-control-radius, 0.5rem)`): run the full `npx vitest run` once before `repos-ship`, not only the changed
  tests, because the ship has no local gate and a CI failure costs about 20 minutes. `just repos-ship` and
  `repos-landed` run from `~/dev/hq`, not from this repo (pipe them with `set -o pipefail`).
- Never run a second Playwright command in a checkout while its gate runs: each run first does `vite build` into the
  same `demo/dist/` and writes `test-results/`, so the other run's pages render nothing for 30 s and its traces vanish
  (ENOENT). Run it in another worktree, or after the gate (B-261126-phone-width-unstyled-root-flaky).
- The visual baselines allow a 1 % pixel diff, and `--update-snapshots` rewrites only failing shots: a small text
  change on a page passes and keeps the old PNG. Regenerate a page you changed with
  `npx playwright test e2e/visual.spec.ts --grep='<slug> matches' --update-snapshots=all` (B-261127-list-text-demo-provide).
  A new demo page needs the same command before the ship: the landing does not run `visual.spec.ts`, so missing
  baselines turn main's `e2e` red and block the release.
  Run its `e2e/worst-case.spec.ts --grep='<slug>'` too: a native `<input type="file">` is wider than 320 px and fails
  "control outside" unless it gets `max-width: 100%` (B-261129-app-generic-pieces).
- A new field or text on a demo page can drift a second visual test that shows the same page (the form-fields change
  broke the "filled variants" shots, found only by CI): after a demo-page change, run `visual.spec.ts` with the page's
  slug as a plain `--grep` (not only `'<slug> matches'`) and regenerate every shot that fails.
- After a change to `demo/src/DemoPage.vue`, run `pins-phone.spec.ts` and `shell-matrix.spec.ts`: they shoot one element
  of a demo page. An element shot goes through `snapToWholePixel` (`e2e/pin.ts`: pinned font, whole-pixel position), so
  content added above the element does not move its rows.
- Screenshot text is drawn with the font `e2e/visual.css` carries, never one installed on the host; a shot that is
  measured before it is taken adds that file to the page first.
- A test that renders a generic component (`UiDataTable`, `generic="T"`) through `h()` gets `T = unknown` and fails
  vue-tsc: write that consumer as a small SFC fixture under `tests/fixtures/` (the template infers `T`), never a cast.
  To fake the clipboard, define only `navigator.clipboard` (`Object.defineProperty`, removed in `afterEach`): a
  stubbed spread copy of `navigator` loses `userAgent` and Vuetify throws at `createVuetify`.
- axe runs on a mounted fragment, so tests disable the page-level `region` rule (`axeOptions`); every other rule stays on.
  jsdom computes no colours, so axe in Vitest never checks contrast: a contrast fix gets a Playwright spec that injects
  axe with only `color-contrast` (`e2e/filled-label-contrast.spec.ts`), and it must fail on the old CSS first.
- The filled field's label sits outside `.ui-field__box`, so it would take the host's `color`: it sets
  `color: var(--ui-field-fg, CanvasText)` itself, and `e2e/filled-label-contrast.spec.ts` asserts it equals the box's.
- The EFF word list has hyphenated words (`felt-tip`, `t-shirt`, `yo-yo`) and passphrases join with "-": a test that
  splits a phrase rejoins them (`joinHyphenated` in `tests/generatePassword.test.ts`), or it fails 1 run in 400.
- No Vuetify typography class (`text-caption`, `text-h6`, `text-body-medium`, ...) in a component. Vuetify 3 and 4
  share none of them and the peer range allows both, so a component sets its type size in its own CSS
  (`tests/vuetifyTypography.test.ts`). The demo runs on the dev major (4) and uses its MD3 names.
- Forced colours drop backgrounds and shadows, so a selected, current or pressed state drawn as a tint needs a
  `@media (forced-colors: active)` rule with `SelectedItem`/`SelectedItemText` (`tests/forcedColors.test.ts` fails
  without one). `focus.css` forces `outline-color: Highlight !important` there, so a selected item's focus ring moves
  outward (`outline-offset: var(--focus-offset, 2px)`) instead of changing colour. Shadows and scrims read
  `--ui-shadow-raised`, `--ui-shadow-overlay` and `--ui-scrim`; a raw colour outside a `var()` fallback fails
  `tests/rawColours.test.ts`.
- Components use `useId` for `aria-controls` ids: keep it inside `setup` (SSR-safe), never a module counter.
- No Vuetify import yet: components are plain HTML + CSS so they work with or without Vuetify; `vuetify` stays a peer
  for components that will wrap it.

## Tasks live in HQ

This repo keeps no `docs/backlog/B-*.md` files: its tasks live in HQ's backlog (`backlog_repo.source = hub`,
exported at `d16c26a243a6d898d9f7dfb5cf7dbb431c9b362d`). Pick, claim, note, file and close them with the `hq` MCP (`backlog_next`,
`backlog_file`, `backlog_done`) or `hq backlog`; the `no-backlog-files` hook refuses an item file. The old
text of an item: `git show d16c26a243a6d898d9f7dfb5cf7dbb431c9b362d:docs/backlog/<id>.md`. Practice:
[tasks-in-hq](https://github.com/evocaslab/hq/blob/main/practices/tasks-in-hq.md).
