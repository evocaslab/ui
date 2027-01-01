#!/usr/bin/env bash
# Check the library boundaries of docs/boundaries.md on the sources in src/.
#
# Usage: scripts/boundaries.sh
#
#   peers    src/ imports only relative paths and the peers (vue, vue-router, vuetify); `vite` and `node:*` only in
#            src/vite/ (the build-stamp plugin, which runs in the consumer's build, never in the browser); the optional
#            peer `leaflet` only in the files of the `./map` entry, so no other entry needs it installed; the type
#            declarations of a dev-time entry may name its tool (`eslint` in src/lint/*.d.ts, `@playwright/test` in
#            src/testing/*.d.ts), which the user of that entry already has
#   layers   src/ never imports the demo, the tests, the e2e specs or the repo scripts
#   network  src/ never fetches (fetch, XMLHttpRequest, WebSocket, EventSource): a component takes data and emits events
#
# One line per problem, then exit 1; prints "ok: ..." and exits 0 when clean. Run by `dossier check` (boundaries).
# No network, no build: text matching over the sources (bash 3.2, GNU and BSD grep).
set -euo pipefail

cd "$(dirname "$0")/.."
problems=0

report() {
    echo "$1"
    problems=$((problems + 1))
}

# Every `from '<spec>'`, `import '<spec>'` and `import('<spec>')` in src/ code, as "file:line:spec". The keyword must
# stand alone: `getAttribute("data-from") || x.getAttribute("y")` is not an import.
specs="$(grep -rnoE --include='*.ts' --include='*.js' --include='*.vue' \
    "(^|[^-_.[:alnum:]])(from|import)[[:space:]]*\(?[[:space:]]*['\"][^'\"]+['\"]" src |
    sed -E "s/^([^:]+:[0-9]+):.*['\"]([^'\"]+)['\"]$/\1:\2/" || true)"

while IFS= read -r row; do
    [[ -n "${row}" ]] || continue
    file="${row%%:*}"
    # Drop "file:" and "line:"; the rest is the spec (a `node:x` spec keeps its own colon).
    spec="${row#*:}"
    spec="${spec#*:}"
    case "${spec}" in
    */demo/* | */tests/* | */e2e/* | */scripts/* | demo/* | tests/* | e2e/* | scripts/*)
        report "layers: ${row}"
        ;;
    .* | vue | vue-router | vuetify | vuetify/*) ;;
    # @evocaslab/ui and its brand.css are only text here: the virtual module brandPlugin writes for the consumer.
    vite | node:* | @evocaslab/ui | @evocaslab/ui/brand.css | @evocaslab/ui/vite)
        case "${file}" in
        src/vite/*) ;;
        *) report "peers: ${row} (vite and node:* only in src/vite/)" ;;
        esac
        ;;
    leaflet | leaflet/*)
        case "${file}" in
        src/map/* | src/UiMap.vue | src/UiPointPicker.vue) ;;
        *) report "peers: ${row} (leaflet only in the ./map entry's files)" ;;
        esac
        ;;
    eslint)
        case "${file}" in
        src/lint/*.d.ts) ;;
        *) report "peers: ${row} (eslint only in the types of the lint entry)" ;;
        esac
        ;;
    @playwright/test)
        case "${file}" in
        src/testing/*.d.ts) ;;
        *) report "peers: ${row} (@playwright/test only in the types of the testing entries)" ;;
        esac
        ;;
    *)
        # A comment line that shows how to import something is documentation, not an import.
        line="${row#*:}"
        if ! grep -qE '^[[:space:]]*(//|\*|/\*)' < <(sed -n "${line%%:*}p" "${file}"); then
            report "peers: ${row} (not a peer: vue, vue-router, vuetify)"
        fi
        ;;
    esac
done <<<"${specs}"

# A bare `fetch(` call only: a method named fetch (`adapter.fetch(`) takes data the consumer owns, and a comment line
# (` * `, `//`) that names the call is documentation.
if hits="$(grep -rnE '(^|[^.[:alnum:]_])fetch\(|XMLHttpRequest|new WebSocket|new EventSource' src | grep -vE '^[^:]+:[0-9]+:[[:space:]]*(\*|//|/\*)' || true)" && [[ -n "${hits}" ]]; then
    while IFS= read -r line; do
        report "network: ${line}"
    done <<<"${hits}"
fi

if [[ "${problems}" -gt 0 ]]; then
    echo "${problems} boundary problem(s)" >&2
    exit 1
fi
echo "ok: src/ imports only its peers, never the demo or tests, and never fetches"
