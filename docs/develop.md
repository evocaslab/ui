# Develop

For a contributor. The rules for agents and the full command list are in [AGENTS.md](../AGENTS.md).

```bash
just setup-all   # tools, hooks (needs Node.js and pnpm)
just q-fast      # edit loop
just q-check     # landing gate: vue-tsc, ESLint smell rules, Vitest (with axe a11y checks), browser smoke, script checks
just q-e2e       # only the browser smoke journeys and the specs mapped to your changed paths (browser in the pinned Docker image)
just q-e2e-full  # the whole browser suite (about 12 min); also run by CI on main and nightly
just q-changelog-tags     # released CHANGELOG sections equal their tags (new entries go under Unreleased)
just q-version-pin        # the README install line, package.json and the newest tag name the same version
just q-perf      # list performance: the 10 000-row demo's scroll fps and filter re-render ms (not in the gate)
just release 0.2.0        # clean main, gate pass, green full browser suite: tag v0.2.0 (add `push` to push it)
```

The public API is what `src/index.ts` exports. Tags are never moved or deleted.

A release keeps three places on one version: the `pnpm add github:evocaslab/ui#vX.Y.Z` line in the
[README](../README.md), `version` in `package.json` and the `vX.Y.Z` tag. Bump the first two (and cut the CHANGELOG
section) in the release commit; `just q-version-pin` (a hook in the gate, also run by `just release`) fails when they
differ or when a tag is newer than `package.json`.
