# Development

Moved out of the README. The generated Needs table (tools, packages, network) stays in the [README](../README.md#needs).

```bash
just setup-all && pnpm install --frozen-lockfile   # tools, hooks, JS dependencies (needs Node.js and pnpm)
pnpm exec playwright install chromium   # the browser checks' warm-up starts one on this machine
just q-fast      # edit loop
just q-check     # landing gate: vue-tsc, ESLint smell rules, Vitest (with axe a11y checks), browser smoke, script checks
just q-e2e       # only the browser smoke journeys and the specs mapped to your changed paths (browser in the pinned Docker image)
just q-e2e-full  # the whole browser suite (about 12 min); also run by CI on main and nightly
just q-shots     # every screenshot spec in the pinned image; `just q-shots --update-snapshots` rewrites baselines
just q-changelog-tags     # released CHANGELOG sections equal their tags (new entries go under Unreleased)
just q-release-version    # README install line, package.json version and the newest tag agree
just q-perf      # list performance: the 10 000-row demo's scroll fps and filter re-render ms (not in the gate)
just q-app-copies         # count kit version, shared parts used and local copies per consumer app (weekly chore)
just release 0.2.0        # clean main, gate pass, green full browser suite: tag v0.2.0 (add `push` to push it)
```

The public API is what `src/index.ts` exports. Tags are never moved or deleted.

CI runs the gate (`.github/workflows/check.yml`, once a day through `nightly.yml`), a tag build
(`.github/workflows/release.yml`, no publish step) and the docs site (`.github/workflows/pages.yml`).

`just ci-setup` prepares a job of the organization's shared gate (pnpm, the Python environment, the web dependencies)
before `just q-check`.

## Release version rule

A release commit (`chore: release X.Y.Z`) changes three places together: the install line in the
[README](../README.md#install), `version` in `package.json`, and a `## [X.Y.Z]` section in `CHANGELOG.md`; then
`just release X.Y.Z` tags it. `scripts/release/check_release_version.py` (hook `release-version`, recipe
`just q-release-version`) fails when the README pin and `package.json` differ, or when the newest `vX.Y.Z` tag is
newer than `package.json` (an old pin after a release). A `package.json` version ahead of the newest tag is a release
in preparation and passes.
