"""Recorded trial: two branches that each add an `[Unreleased]` entry merge without a conflict.

The repo's real `.gitattributes` (`CHANGELOG.md merge=union`) is copied into a throwaway repo; the same merge without
it must conflict, so the trial shows the attribute is what makes the merge clean.
"""

import os
import subprocess
from pathlib import Path
from typing import Final

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_BASE: Final[str] = "# Changelog\n\n## [Unreleased]\n\n### Added\n\n- Entry A.\n\n## [0.1.0] - 2026-11-20\n\n- First.\n"


def _git(repo: Path, *args: str) -> subprocess.CompletedProcess[str]:
    # Hooks run the tests with GIT_DIR set; without dropping it, git would act on the real repository.
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    return subprocess.run(  # noqa: S603 - fixed git argv, no shell
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *args],  # noqa: S607 - git from PATH
        cwd=repo,
        env=env,
        capture_output=True,
        text=True,
        check=False,
    )


def _add_entry(repo: Path, branch: str, entry: str) -> None:
    assert _git(repo, "checkout", "-q", "-b", branch, "main").returncode == 0
    changelog = repo / "CHANGELOG.md"
    _ = changelog.write_text(_BASE.replace("### Added\n\n", f"### Added\n\n{entry}\n"), encoding="utf-8")
    assert _git(repo, "commit", "-qam", entry).returncode == 0


def _merge_two_branches(repo: Path, attributes: str) -> subprocess.CompletedProcess[str]:
    assert _git(repo, "init", "-q", "-b", "main").returncode == 0
    _ = (repo / ".gitattributes").write_text(attributes, encoding="utf-8")
    _ = (repo / "CHANGELOG.md").write_text(_BASE, encoding="utf-8")
    assert _git(repo, "add", ".").returncode == 0
    assert _git(repo, "commit", "-qm", "base").returncode == 0
    _add_entry(repo, "one", "- Entry B.")
    _add_entry(repo, "two", "- Entry C.")
    assert _git(repo, "checkout", "-q", "main").returncode == 0
    assert _git(repo, "merge", "-q", "--no-edit", "one").returncode == 0
    return _git(repo, "merge", "-q", "--no-edit", "two")


def test_two_unreleased_entries_merge_cleanly(tmp_path: Path) -> None:
    attributes = (_ROOT / ".gitattributes").read_text(encoding="utf-8")
    assert _merge_two_branches(tmp_path, attributes).returncode == 0
    text = (tmp_path / "CHANGELOG.md").read_text(encoding="utf-8")
    unreleased = text.split("## [0.1.0]")[0]
    assert "- Entry B." in unreleased
    assert "- Entry C." in unreleased
    assert "- Entry A." in unreleased
    assert "<<<<<<<" not in text


def test_without_the_attribute_the_same_merge_conflicts(tmp_path: Path) -> None:
    assert _merge_two_branches(tmp_path, "").returncode != 0
