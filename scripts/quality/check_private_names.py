#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Keep names that must not become public out of this repo's files, branch names and commit messages.

Usage: scripts/quality/check_private_names.py tree            tracked files (staged content), their paths, the branch
       scripts/quality/check_private_names.py message FILE    a commit message file (the commit-msg hook)
The names are never written in this repo. They are read from a local file, one per line: `$PRIVATE_NAMES_FILE`, else
`~/.cache/hq/public-ready-client-names.txt`, which an HQ checkout (`$HQ_ROOT`, default `~/dev/hq`) regenerates first.
Without a list (CI, an outside contributor) the check prints `not checked` and exits 0.
A match ignores case and the separators space, `-` and `_`. A finding names the place, never the matched name.
Exit 1 on a finding.
"""

import os
import re
import subprocess
import sys
from collections.abc import Iterable
from pathlib import Path
from typing import Annotated, Final

import typer

_SEPARATORS: Final[re.Pattern[str]] = re.compile(r"[ _-]+")
_GENERATOR: Final[str] = "scripts/repos/public_ready_private_names.py"
# `git commit -v` appends the diff under this line; it is not part of the message.
_SCISSORS: Final[str] = "# ------------------------ >8 ------------------------"

app = typer.Typer(add_completion=False, no_args_is_help=True)


def fold(text: str) -> str:
    """Lower-case `text` without separators, so one name matches its spellings."""
    return _SEPARATORS.sub("", text.casefold())


def findings(places: Iterable[tuple[str, str]], names: Iterable[str]) -> list[str]:
    """Places (label, text) whose text holds one of `names`."""
    needles = [needle for name in names if (needle := fold(name.strip()))]
    return [label for label, text in places if any(needle in fold(text) for needle in needles)]


def load_names() -> list[str] | None:
    """Return the names from the local list, or None when this machine has none."""
    explicit = os.environ.get("PRIVATE_NAMES_FILE")
    path = Path(explicit) if explicit else Path.home() / ".cache" / "hq" / "public-ready-client-names.txt"
    if not explicit:
        hq = Path(os.environ.get("HQ_ROOT") or Path.home() / "dev" / "hq")
        if (hq / _GENERATOR).is_file():
            # A failed refresh keeps the older list; no list at all is reported by the caller.
            _ = subprocess.run(  # noqa: S603 - fixed argv, no shell
                ["uv", "run", "--script", str(hq / _GENERATOR), "write-clients"],  # noqa: S607 - uv from PATH
                capture_output=True,
                check=False,
            )
    if not path.is_file():
        return None
    return [line for line in path.read_text(encoding="utf-8").splitlines() if line.strip()] or None


def _git(*args: str) -> str:
    return subprocess.run(  # noqa: S603 - fixed git argv, no shell
        ["git", *args],  # noqa: S607 - git from PATH
        capture_output=True,
        check=True,
        encoding="utf-8",
        errors="replace",
    ).stdout


def tree_places() -> Iterable[tuple[str, str]]:
    """Yield the branch name, every tracked path and every staged text line."""
    yield "branch name", _git("rev-parse", "--abbrev-ref", "HEAD")
    for path in _git("ls-files", "-z").split("\0"):
        yield f"path of {path}", path
    # `-I` skips binary files; the pattern "" matches every line.
    for hit in _git("grep", "--cached", "-I", "-n", "-z", "-e", "").split("\n"):
        parts = hit.split("\0", 2)
        if len(parts) == 3:  # noqa: PLR2004 - path, line number, text
            yield f"{parts[0]}:{parts[1]}", parts[2]


def message_places(text: str) -> Iterable[tuple[str, str]]:
    """Yield the lines of a commit message, without git's comment lines and the verbose diff."""
    for number, line in enumerate(text.split(_SCISSORS, maxsplit=1)[0].splitlines(), start=1):
        if not line.startswith("#"):
            yield f"commit message line {number}", line


def _report(places: Iterable[tuple[str, str]]) -> None:
    names = load_names()
    if names is None:
        _ = sys.stderr.write("private names: not checked (no local name list)\n")
        return
    found = findings(places, names)
    for label in found:
        _ = sys.stderr.write(f"private names: {label} holds a name that must not be public; reword it\n")
    if found:
        raise typer.Exit(1)


@app.command()
def tree() -> None:
    """Check the tracked files, their paths and the branch name."""
    _report(tree_places())


@app.command()
def message(file: Annotated[Path, typer.Argument(help="the commit message file")]) -> None:
    """Check one commit message."""
    _report(message_places(file.read_text(encoding="utf-8", errors="replace")))


if __name__ == "__main__":
    app()
