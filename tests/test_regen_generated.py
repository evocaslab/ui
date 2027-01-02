"""`scripts/git/regen-generated.sh` commits every generated doc that moved, and `.gitattributes` keeps ours for each.

The script runs in a throwaway repo with a stand-in `pnpm` that rewrites the docs, as the real test run would.
"""

import os
import subprocess
from pathlib import Path
from typing import Final

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_GENERATED: Final[tuple[str, ...]] = (
    "docs/components.index.json",
    "docs/components.json",
    "docs/components.md",
    "docs/examples.md",
)


def _run(repo: Path, *argv: str, path: Path | None = None) -> str:
    # Hooks run the tests with GIT_DIR set; without dropping it, git would act on the real repository.
    env = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    env |= {
        "GIT_AUTHOR_NAME": "t",
        "GIT_AUTHOR_EMAIL": "t@example.com",
        "GIT_COMMITTER_NAME": "t",
        "GIT_COMMITTER_EMAIL": "t@example.com",
    }
    if path is not None:
        env["PATH"] = f"{path}{os.pathsep}{env['PATH']}"
    return subprocess.run(argv, cwd=repo, env=env, capture_output=True, text=True, check=True).stdout  # noqa: S603 - fixed argv, no shell


def test_a_stale_generated_doc_is_committed_and_the_tree_is_clean(tmp_path: Path) -> None:
    repo = tmp_path / "repo"
    (repo / "docs").mkdir(parents=True)
    for name in _GENERATED:
        _ = (repo / name).write_text("stale\n", encoding="utf-8")
    _ = _run(repo, "git", "init", "-q", "-b", "main")
    _ = _run(repo, "git", "add", ".")
    _ = _run(repo, "git", "-c", "commit.gpgsign=false", "commit", "-qm", "base")
    _ = _run(repo, "git", "config", "commit.gpgsign", "false")
    stand_in = tmp_path / "bin"
    stand_in.mkdir()
    pnpm = stand_in / "pnpm"
    writes = "".join(f"echo fresh > {name}\n" for name in _GENERATED)
    _ = pnpm.write_text(f"#!/usr/bin/env bash\n{writes}", encoding="utf-8")
    pnpm.chmod(0o755)

    _ = _run(repo, str(_ROOT / "scripts/git/regen-generated.sh"), path=stand_in)

    assert _run(repo, "git", "status", "--porcelain") == ""
    assert sorted(_run(repo, "git", "show", "--name-only", "--format=", "HEAD").split()) == list(_GENERATED)


def test_every_generated_doc_keeps_our_side_in_a_merge() -> None:
    attributes = (_ROOT / ".gitattributes").read_text(encoding="utf-8")
    for name in _GENERATED:
        assert f"{name} merge=generated-keep-ours\n" in attributes
