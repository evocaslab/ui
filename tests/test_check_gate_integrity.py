"""`scripts/quality/check_gate_integrity.py` on a real diff: an `expect(` turned into a poll keeps its assertion.

`expect.poll(`, `expect.soft(` and `expect.element(` count as assertions, so the conversion is no finding; dropping
the assertion still is. B-261129-integrity-counts-expect-poll.
"""

import os
import subprocess
import sys
from pathlib import Path
from typing import Final

import pytest

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_SCRIPT: Final[Path] = _ROOT / "scripts" / "quality" / "check_gate_integrity.py"
_BEFORE: Final[str] = "test('n', async () => {\n  expect(n).toBe(1)\n})\n"


def _env() -> dict[str, str]:
    # Hooks run the tests with GIT_DIR set; without dropping it, git would act on the real repository.
    return {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}


def _git(repo: Path, *args: str) -> None:
    _ = subprocess.run(  # noqa: S603 - fixed git argv, no shell
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *args],  # noqa: S607 - git from PATH
        cwd=repo,
        env=_env(),
        capture_output=True,
        check=True,
    )


def _check(tmp_path: Path, after: str) -> subprocess.CompletedProcess[str]:
    spec = tmp_path / "e2e" / "a.spec.ts"
    spec.parent.mkdir()
    _ = spec.write_text(_BEFORE, encoding="utf-8")
    _git(tmp_path, "init", "-q", "-b", "main")
    _git(tmp_path, "add", ".")
    _git(tmp_path, "commit", "-qm", "base")
    _ = spec.write_text(_BEFORE.replace("  expect(n).toBe(1)", after), encoding="utf-8")
    return subprocess.run(  # noqa: S603 - the script under test, no shell
        [sys.executable, str(_SCRIPT), "HEAD"], cwd=tmp_path, env=_env(), capture_output=True, text=True, check=False
    )


@pytest.mark.parametrize(
    "after",
    [
        "  await expect.poll(() => n).toBe(1)",
        "  expect.soft(n).toBe(1)",
        "  await expect.element(n).toBeVisible()",
    ],
)
def test_expect_variant_keeps_the_assertion(tmp_path: Path, after: str) -> None:
    result = _check(tmp_path, after)
    assert result.returncode == 0, result.stdout + result.stderr
    assert "no weakened gate" in result.stdout


def test_dropped_assertion_is_still_found(tmp_path: Path) -> None:
    result = _check(tmp_path, "  void n")
    assert result.returncode == 1
    assert "assertions removed" in result.stdout
