#!/usr/bin/env bash
# Cut a release of a library repo: tag = manifest version, green gate, CHANGELOG section, annotated tag.
# (HQ practices/shared-libraries.md rule 4, releases-and-versions.md).
# Usage: scripts/release/release.sh <version> [push]
#   <version>  e.g. 1.2.0, no "v"; must equal the version in Cargo.toml / package.json
#   push       also push the tag to origin (without it the tag stays local)
# Steps: release-check (clean main, tag free, tag = manifest), a recorded gate pass for this tree, a CHANGELOG.md
# section "## [<version>]", the optional scripts/release/pre-tag.sh (the Rust variant runs cargo-semver-checks),
# then `git tag -a v<version>`. Tags are never moved or deleted: a bad release is superseded by the next patch.
set -euo pipefail

usage() {
    sed -n '3,9s/^# \{0,1\}//p' "${0}" >&2
    exit 2
}

[[ "${1:-}" == -h || "${1:-}" == --help || -z "${1:-}" ]] && usage

version="${1}"
push="${2:-}"
[[ "${push}" == "" || "${push}" == push ]] || usage
if [[ ! "${version}" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.-]+)?$ ]]; then
    echo "release: '${version}' is not a SemVer version like 1.2.0" >&2
    exit 2
fi
tag="v${version}"

cd "$(git rev-parse --show-toplevel)"
scripts/release/check.sh "${tag}"
# README install line = package.json = newest tag (this release's tag does not exist yet, so a bump passes)
uv run --script scripts/release/check_release_version.py
just q-gate-cached
if ! grep -Eq "^## \[${version//./\\.}\]" CHANGELOG.md; then
    echo "release: CHANGELOG.md has no '## [${version}]' section" >&2
    exit 1
fi
if [[ -x scripts/release/pre-tag.sh ]]; then
    scripts/release/pre-tag.sh "${version}"
fi

# Printed for the person releasing (docs/lifecycle.md); it changes nothing and deprecates nothing.
uv run --script scripts/release/part_report.py

git tag -a "${tag}" -m "Release ${tag}"
echo "release: created tag ${tag} on $(git rev-parse --short HEAD)"
if [[ "${push}" == push ]]; then
    # The tag only: main reaches origin through pull requests (and may have moved since), and pre-tag.sh has already
    # required CI's green run of this commit, so it is there.
    git push origin "${tag}"
    echo "release: pushed ${tag}"
else
    echo "release: not pushed; the tag exists now, so push it with: git push origin ${tag}"
fi
