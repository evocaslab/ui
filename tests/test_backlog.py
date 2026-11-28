"""Tests for scripts/docs/backlog.py: numeric priority, size, due and the listing order."""

import subprocess
import sys
from pathlib import Path
from typing import Final

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_SCRIPT: Final[Path] = _ROOT / "scripts" / "docs" / "backlog.py"


def _item(directory: Path, slug: str, extra: str = "") -> None:
    text = (
        f"---\nid: B-261101-{slug}\nstatus: todo\nrequested: 2026-11-01\narea: tooling\n{extra}---\n\n# Title {slug}\n"
    )
    _ = (directory / f"B-261101-{slug}.md").write_text(text, encoding="utf-8")


def _run(directory: Path, *args: str) -> subprocess.CompletedProcess[str]:
    return subprocess.run(  # noqa: S603 - the script under test, no shell
        [sys.executable, str(_SCRIPT), "--dir", str(directory), *args],
        capture_output=True,
        text=True,
        check=False,
    )


def test_numbers_pass_and_words_are_rejected(tmp_path: Path) -> None:
    _item(tmp_path, "num", "priority: -10\nsize: s\ndue: 2026-12-01\n")
    assert _run(tmp_path, "--check").returncode == 0
    _item(tmp_path, "word", "priority: high\n")
    result = _run(tmp_path, "--check")
    assert result.returncode == 1
    assert "priority: high" in result.stderr
    assert "old word" in result.stderr


def test_bad_size_and_due_are_reported(tmp_path: Path) -> None:
    _item(tmp_path, "bad", "size: huge\ndue: soon\n")
    result = _run(tmp_path, "--check")
    assert "unknown size `huge`" in result.stderr
    assert "`due` is not a YYYY-MM-DD date" in result.stderr


def test_listing_sorts_by_priority_and_marks_it(tmp_path: Path) -> None:
    _item(tmp_path, "aaa")
    _item(tmp_path, "low", "priority: -10\n")
    _item(tmp_path, "top", "priority: 12\n")
    lines = [line for line in _run(tmp_path).stdout.splitlines() if line.startswith("- ")]
    assert [line.split()[1] for line in lines] == ["B-261101-top", "B-261101-aaa", "B-261101-low"]
    assert "(high 12)" in lines[0]
    assert "(low -10)" in lines[2]
