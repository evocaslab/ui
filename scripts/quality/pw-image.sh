#!/usr/bin/env bash
# Run a command with Playwright's browser in the pinned image (e2e/playwright-image.env), so screenshots match the
# baselines on every Linux machine and in CI.
#
# Usage: scripts/quality/pw-image.sh <command...>     e.g. scripts/quality/pw-image.sh pnpm exec playwright test
#
# `playwright run-server` runs in the container (host network, `pwuser`, read-only root, `--init`, `--ipc=host`);
# the command runs on the host and connects to it through PW_TEST_CONNECT_WS_ENDPOINT. The container stops when the
# command ends. Needs Docker. Linux + macOS (bash 3.2).
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PLAYWRIGHT_IMAGE=""
PLAYWRIGHT_VERSION=""
# shellcheck source=/dev/null
. "${root}/e2e/playwright-image.env"

port="${PW_IMAGE_PORT:-$((20000 + $$ % 20000))}"
name="pw-image-$$"
docker run -d --rm --name "${name}" --init --ipc=host --network host --user pwuser --read-only \
  --tmpfs /tmp:exec --tmpfs /home/pwuser:exec,uid=1001,gid=1001 -w /home/pwuser \
  "${PLAYWRIGHT_IMAGE}" npx -y "playwright@${PLAYWRIGHT_VERSION}" run-server --port "${port}" --host 127.0.0.1 \
  >/dev/null
trap 'docker stop -t 2 "${name}" >/dev/null 2>&1 || true' EXIT

# Wait for the server's line; no match when the container exits first (the first run downloads the Playwright
# package into the tmpfs). A pipe into grep would wait for `docker logs -f` to end after the match, and it never
# does: read the lines in this shell instead (the log follower ends with the container, stopped by the trap).
ready=0
while IFS= read -r line; do
  case "${line}" in
    "Listening on"*)
      ready=1
      break
      ;;
    *) ;;
  esac
done < <(docker logs -f "${name}" 2>&1)
if [[ "${ready}" != 1 ]]; then
  echo "pw-image: the browser server did not start" >&2
  exit 1
fi

PW_TEST_CONNECT_WS_ENDPOINT="ws://127.0.0.1:${port}/" "$@"
