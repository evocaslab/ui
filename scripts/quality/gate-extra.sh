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
    stage phone-width pnpm exec playwright test
    stage pnpm-audit pnpm audit --prod
  fi
}
