#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Check that the README install line, package.json and the newest git tag name the same version.

Usage: scripts/release/check_version_pin.py [README] [PACKAGE_JSON]   (`just q-version-pin`)
  The README install line is the `pnpm add github:evocaslab/ui#vX.Y.Z` command. It must equal the `version` in
  package.json. The newest `vX.Y.Z` tag must equal it too, except while a release is being prepared (package.json
  is newer than every tag: the bump commit comes before `just release` tags it). A tag newer than package.json, a
  README pin that differs, or a README without an install line fails with exit 1, one line per problem on stderr.
  A repository with no `vX.Y.Z` tag (a shallow CI clone) skips the tag part.
Why: the pin in the README went stale once (0.66.0 in package.json, v0.66.1 tagged); a consumer copies this line.
"""

import re
import subprocess
import sys
from pathlib import Path
from typing import Annotated, Final

import typer

_PIN: Final[re.Pattern[str]] = re.compile(r"pnpm add github:evocaslab/ui#v(\d+\.\d+\.\d+)\b")
_TAG: Final[re.Pattern[str]] = re.compile(r"^v(\d+\.\d+\.\d+)$")
# package.json keeps its own `version` at two spaces of indent (a nested one is deeper).
_VERSION: Final[re.Pattern[str]] = re.compile(r'^  "version": "(\d+\.\d+\.\d+)"', re.MULTILINE)

Version = tuple[int, int, int]


def parse(version: str) -> Version:
    """Parse `X.Y.Z` into a comparable tuple."""
    major, minor, patch = (int(part) for part in version.split("."))
    return (major, minor, patch)


def readme_pins(text: str) -> list[str]:
    """Return every version named by an install line of the README, in order."""
    return _PIN.findall(text)


def newest_tag(tags: list[str]) -> str | None:
    """Return the highest `vX.Y.Z` tag as `X.Y.Z`, or None when there is none."""
    versions = [match.group(1) for tag in tags if (match := _TAG.match(tag))]
    return max(versions, key=parse, default=None)


def problems(readme: str, package_version: str, tags: list[str]) -> list[str]:
    """Return one message per disagreement between the README pin, package.json and the newest tag."""
    found: list[str] = []
    pins = readme_pins(readme)
    if not pins:
        found.append("README has no `pnpm add github:evocaslab/ui#vX.Y.Z` install line")
    found.extend(
        f"README install line pins v{pin}, package.json is {package_version}" for pin in pins if pin != package_version
    )
    newest = newest_tag(tags)
    if newest is not None and newest != package_version and parse(newest) >= parse(package_version):
        found.append(f"newest tag is v{newest}, package.json is {package_version}")
    return found


def git_tags() -> list[str]:
    """The tag names of the current repository."""
    shown = subprocess.run(
        ["git", "tag", "--list"],  # noqa: S607 - git from PATH
        capture_output=True,
        text=True,
        check=True,
    )
    return shown.stdout.split()


def main(
    readme: Annotated[str, typer.Argument(help="The README with the install line.")] = "README.md",
    package: Annotated[str, typer.Argument(help="The package.json holding the version.")] = "package.json",
) -> None:
    """Fail when the README install line, package.json and the newest tag disagree."""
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
