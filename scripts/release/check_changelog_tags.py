#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Check that every released CHANGELOG.md section still equals the same section at its tag.

Usage: scripts/release/check_changelog_tags.py [FILE]   (`just q-changelog-tags`; default FILE: CHANGELOG.md)
  For each `## [X.Y.Z] - date` section, compares it with the same section in `git show vX.Y.Z:CHANGELOG.md`
  (a section runs from its heading to the next `## [` heading, the compare-link footer or the end; trailing blank
  lines are ignored).
  A changed section or a section missing at its tag fails with exit 1, one line per section on stderr.
  A version with no tag yet is compared with the same section on `origin/main` when that has one (a release merged
  but not yet tagged); a release branch's new section is not there, so it passes. A missing file passes.
Why: a branch cut before a release can merge its entries into the released section; they belong under Unreleased.
"""

import re
import subprocess
import sys
from collections.abc import Callable
from pathlib import Path
from typing import Annotated, Final

import typer

_HEADING: Final[re.Pattern[str]] = re.compile(r"^## \[")
_RELEASED: Final[re.Pattern[str]] = re.compile(r"^## \[(\d+\.\d+\.\d+)\]")
# The compare-link footer (`[0.2.0]: https://…`) grows with every release, so it belongs to no section.
_LINK_REFERENCE: Final[re.Pattern[str]] = re.compile(r"^\[[^\]]+\]: \S")

TagReader = Callable[[str], str | None]
"""Return CHANGELOG.md's text at the given tag, or None when the tag does not exist."""


def sections(text: str) -> dict[str, str]:
    """Map each released version to its section text (heading included, trailing blank lines stripped)."""
    found: dict[str, str] = {}
    version: str | None = None
    lines: list[str] = []

    def flush() -> None:
        if version is not None:
            found[version] = "\n".join(lines).rstrip()

    for line in text.splitlines():
        if _HEADING.match(line):
            flush()
            match = _RELEASED.match(line)
            version = match.group(1) if match else None
            lines = [line]
        elif _LINK_REFERENCE.match(line):
            flush()
            version = None
        else:
            lines.append(line)
    flush()
    return found


def problems(text: str, read_tag: TagReader, base_text: str | None = None) -> list[str]:
    """Return one message per released section that differs from (or is missing at) its tag.

    A version with no tag yet is compared with `base_text` (the base branch's changelog) when that has its section.
    """
    base = sections(base_text or "")
    found: list[str] = []
    for version, section in sections(text).items():
        tagged_text = read_tag(f"v{version}")
        if tagged_text is None:
            if base.get(version, section) != section:
                found.append(f"[{version}]: differs from the base branch; move the new entry under ## [Unreleased]")
            continue
        tagged = sections(tagged_text).get(version)
        if tagged is None:
            found.append(f"[{version}]: tag v{version} has no such section in its CHANGELOG.md")
        elif tagged != section:
            found.append(
                f"[{version}]: differs from tag v{version}; move the new entry under ## [Unreleased]",
            )
    return found


def git_tag_reader(name: str) -> TagReader:
    """A TagReader over `git show <tag>:<name>` in the current repository."""

    def read(tag: str) -> str | None:
        exists = subprocess.run(  # noqa: S603 - fixed git argv, no shell
            ["git", "rev-parse", "--verify", "--quiet", f"refs/tags/{tag}"],  # noqa: S607 - git from PATH
            capture_output=True,
            check=False,
        )
        if exists.returncode != 0:
            return None
        shown = subprocess.run(  # noqa: S603 - fixed git argv, no shell
            ["git", "show", f"{tag}:{name}"],  # noqa: S607 - git from PATH
            capture_output=True,
            text=True,
            check=False,
        )
        return shown.stdout if shown.returncode == 0 else ""

    return read


def read_base(name: str) -> str | None:
    """The changelog on origin/main, or None where there is no such ref or file."""
    shown = subprocess.run(  # noqa: S603 - fixed git argv, no shell
        ["git", "show", f"origin/main:{name}"],  # noqa: S607 - git from PATH
        capture_output=True,
        text=True,
        check=False,
    )
    return shown.stdout if shown.returncode == 0 else None


def main(
    file: Annotated[str, typer.Argument(help="The changelog to check.")] = "CHANGELOG.md",
) -> None:
    """Fail when a released changelog section differs from the same section at its tag."""
    path = Path(file)
    if not path.exists():
        return
    name = path.as_posix()
    messages = problems(path.read_text(encoding="utf-8"), git_tag_reader(name), read_base(name))
    for message in messages:
        _ = sys.stderr.write(f"{path}: {message}\n")
    if messages:
        raise typer.Exit(1)


if __name__ == "__main__":
    typer.run(main)
