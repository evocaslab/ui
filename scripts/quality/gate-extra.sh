# shellcheck shell=bash
# Vue stages of the gate, sourced by gate.sh (HQ practices/shared-libraries.md, "Library repo layout").
# shellcheck disable=SC2034 # read by gate.sh, which sources this file
prek_skip=(vue-tsc vitest)
# shellcheck disable=SC2034 # as above: no Python package here, so no coverage run
pytest_args=()

extra_stages() {
  stage pnpm-install pnpm install --frozen-lockfile
  stage vue-tsc pnpm exec vue-tsc --noEmit
  # Smell rules (size, complexity, props count); exceptions with reasons are in eslint.config.js.
  stage eslint pnpm exec eslint src demo
  if [[ "$1" == "full" ]]; then
    stage vitest pnpm exec vitest run
    # Only the smoke journeys and the specs mapped to the changed paths (scripts/quality/e2e.py). The full suite runs
    # on main and nightly, and `just release` refuses without a green run (AGENTS.md "Dev flow"). CI runs its browser
    # tests in their own jobs (check.yml) and sets GATE_SKIP_E2E=1 here.
    if [[ "${GATE_SKIP_E2E:-}" != "1" ]]; then
      stage e2e-smoke uv run --script scripts/quality/e2e.py run
    fi
    stage pnpm-audit pnpm audit --prod
  fi
}
