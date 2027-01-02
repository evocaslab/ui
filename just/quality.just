# Vue library: lint, types, tests and the full quality gate.

# Fast edit loop: fixers, vue-tsc, ruff checks, ty on changed files
[group('quality')]
q-fast:
    scripts/quality/gate.sh fast

# Landing gate before claiming done: fixers, vue-tsc, Vitest with axe, browser smoke, audit, script checks; records a pass
[group('quality')]
q-check:
    scripts/quality/gate.sh full

# Browser smoke journeys plus the specs mapped to the changed paths (what the gate and the PR check run)
[group('quality')]
q-e2e:
    uv run --script scripts/quality/e2e.py run

# Whole browser suite (about 12 min) under the machine's heavy lock; a green clean run is the release record
[group('quality')]
q-e2e-full:
    if command -v hq >/dev/null; then hq machine-heavy uv run --script scripts/quality/e2e.py full; else uv run --script scripts/quality/e2e.py full; fi

# Every screenshot spec in the pinned browser image; `--update-snapshots` there rewrites the baselines
[group('quality')]
q-shots *args:
    scripts/quality/pw-image.sh pnpm exec playwright test $(grep -l toHaveScreenshot e2e/*.spec.ts) {{ args }}

# The quarantined browser specs (flaky ones, left out of the landing set); never fails
[group('quality')]
q-e2e-quarantine:
    uv run --script scripts/quality/e2e.py quarantine

# Ommascan static scan with the public profile; one result line, findings are fixed or recorded in docs/security.md
[group('quality')]
q-ommascan *args:
    scripts/quality/ommascan.sh {{ args }}

# Tests only (Vitest and the script tests, no fixers); exit code = test result
[group('quality')]
q-test *args:
    pnpm exec vitest run {{ args }}
    uv run pytest

# Exit 0 if the current clean tree passed `just q-check` (in any worktree)
[group('quality')]
q-passed:
    scripts/quality/gate.sh passed

# Exit 0 if this tree has a gate pass, local or HQ's record of the same tree (what `just release` asks for)
[group('quality')]
q-gate-cached:
    scripts/release/gate_passed.sh

# Did the work land? Per commit or branch: ancestor of origin's default branch; also the primary checkout is clean and level
[group('quality')]
[positional-arguments]
q-landed *args:
    scripts/quality/landed-check.sh "$@"

# Format and lint the repo scripts with ruff UNSAFE fixes (the gate uses safe fixes only; review `git diff` after this), then the type-hatch check
[group('quality')]
q-lint:
    uv run ruff format .
    uv run ruff check . --fix --unsafe-fixes
    uv run --script scripts/quality/check_type_hatches.py

# List performance measure (10 000-row demo: scroll fps, filter re-render ms, load average); one line, not in the gate
[group('quality')]
[positional-arguments]
q-perf *args:
    @scripts/quality/perf.sh "$@"

# Fail on a type-checker suppression or cast without a reason comment (also a gate stage)
[group('quality')]
q-type-hatches:
    uv run --script scripts/quality/check_type_hatches.py

# Check ARCHITECTURE.md: review date, accTitle/accDescr, palette classDefs, classed boxes (also a gate stage)
[group('quality')]
q-architecture:
    uv run --script scripts/docs/check_architecture.py

# Check that brand/generated/ is what brand.yaml gives, with the pinned brandforge (also a prek hook in the gate)
[group('quality')]
q-brand:
    scripts/quality/brandforge.sh check

# Rewrite brand/generated/ from brand.yaml with the pinned brandforge
[group('quality')]
q-brand-build:
    scripts/quality/brandforge.sh build

# Check that every released CHANGELOG.md section equals the same section at its tag (also a prek hook in the gate)
[group('quality')]
q-changelog-tags:
    uv run --script scripts/release/check_changelog_tags.py

# README install line, package.json version and the newest tag agree (also a prek hook in the gate)
[group('quality')]
q-release-version:
    uv run --script scripts/release/check_release_version.py

# Authoritative type check: vue-tsc for the package, basedpyright for the repo scripts
[group('quality')]
q-types:
    pnpm exec vue-tsc --noEmit
    uv run basedpyright

# Run all pre-commit hooks on all files
[group('quality')]
q-pre-commit-all:
    uv run prek run --all-files

# Dead code, complexity and maintainability report (not in the gate)
[group('quality')]
q-metrics:
    uv run vulture packages --min-confidence 80
    uv run radon cc packages -a -nb
    uv run radon mi packages -nb

# Flag a branch diff that weakens a gate (skipped tests, fewer assertions, --no-verify, raised timeouts, bare suppressions) unless a Gate-change: line records why
[group('quality')]
q-integrity base='':
    scripts/quality/check_gate_integrity.py {{ base }}

# List kit version, shared parts used and local copies per consumer app (weekly chore; pass app or repos paths)
[group('quality')]
q-app-copies *args:
    uv run --script scripts/quality/app_copies.py {{ args }}

# Scan the whole git history for leaked secrets (gitleaks; monthly and when adopting)
[group('quality')]
q-secrets:
    prek run gitleaks-history --hook-stage manual --all-files
