#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Check that the README install line, package.json's version and the newest release tag agree.

Usage: scripts/release/check_release_version.py [--readme README.md] [--package package.json]
  (`just q-release-version`, hook `release-version`)
  Fails with exit 1, one line per problem on stderr, when
  - the README has no `github:evocaslab/ui#vX.Y.Z` install line, or its version differs from package.json, or
  - the newest `vX.Y.Z` tag is newer than package.json (a release was tagged but the version was not bumped).
  A package.json version ahead of the newest tag is a release in preparation (`just release` tags it) and passes.
Why: the install line is the pin consumers copy; an old pin after a release sends them to an old version.
"""

import re
import subprocess
import sys
from pathlib import Path
from typing import Annotated, Final

import typer

_INSTALL: Final[re.Pattern[str]] = re.compile(r"github:evocaslab/ui#v(\d+\.\d+\.\d+)\b")
_TAG: Final[re.Pattern[str]] = re.compile(r"^v(\d+)\.(\d+)\.(\d+)$")
# package.json keeps its own `version` at two spaces of indent (a nested one is deeper).
_VERSION: Final[re.Pattern[str]] = re.compile(r'^  "version": "(\d+\.\d+\.\d+)"', re.MULTILINE)

Version = tuple[int, int, int]


def parse_version(text: str) -> Version | None:
    """Parse `X.Y.Z` (no prerelease) into a tuple, or None."""
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)", text)
    return (int(match[1]), int(match[2]), int(match[3])) if match else None


def newest_tag(tags: list[str]) -> Version | None:
    """Return the highest `vX.Y.Z` among the tags, ignoring others."""
    found = [(int(m[1]), int(m[2]), int(m[3])) for tag in tags if (m := _TAG.match(tag))]
    return max(found, default=None)


def show(version: Version) -> str:
    """Format a version tuple as `X.Y.Z`."""
    return ".".join(str(part) for part in version)


def problems(readme: str, package_version: str, tags: list[str]) -> list[str]:
    """Return one message per disagreement between README pin, package.json version and newest tag."""
    found: list[str] = []
    pinned = _INSTALL.search(readme)
    package = parse_version(package_version)
    if package is None:
        return [f"package.json version '{package_version}' is not X.Y.Z"]
    if pinned is None:
        found.append("README has no install line `github:evocaslab/ui#vX.Y.Z`")
    elif pinned[1] != package_version:
        found.append(f"README pins v{pinned[1]} but package.json is {package_version}")
    latest = newest_tag(tags)
    if latest is not None and latest > package:
        found.append(f"newest tag is v{show(latest)} but package.json is {package_version}")
    return found


def git_tags() -> list[str]:
    """List the tags of the current repository."""
    done = subprocess.run(
        ["git", "tag", "--list", "v*"],  # noqa: S607 - git from PATH
        capture_output=True,
        text=True,
        check=True,
    )
    return done.stdout.split()


def main(
    readme: Annotated[str, typer.Option(help="The README with the install line.")] = "README.md",
    package: Annotated[str, typer.Option(help="The package.json with the version.")] = "package.json",
) -> None:
    """Fail when the README install pin, package.json and the newest tag disagree."""
    found = _VERSION.search(Path(package).read_text(encoding="utf-8"))
    if found is None:
        _ = sys.stderr.write(f"{package}: no top-level `version` of the form X.Y.Z\n")
        raise typer.Exit(1)
    version = found.group(1)
    messages = problems(Path(readme).read_text(encoding="utf-8"), version, git_tags())
    for message in messages:
        _ = sys.stderr.write(f"{readme}: {message}\n")
    if messages:
        raise typer.Exit(1)


if __name__ == "__main__":
    typer.run(main)
