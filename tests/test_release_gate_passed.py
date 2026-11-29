"""`scripts/release/gate_passed.sh`: a release accepts the local gate pass or HQ's pass for the same tree.

The script runs from a copy in a temp dir, next to a stub `scripts/quality/gate.sh passed`; a stub `hq` on PATH plays
`hq q-gate-cached <log>` (it writes the log the real recipe writes). B-261129-release-accepts-ship-gate-pass.
"""

import os
import shutil
import stat
import subprocess
from pathlib import Path
from typing import Final

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_SCRIPT: Final[Path] = _ROOT / "scripts" / "release" / "gate_passed.sh"


def _executable(path: Path, body: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    _ = path.write_text(f"#!/usr/bin/env bash\n{body}\n", encoding="utf-8")
    path.chmod(path.stat().st_mode | stat.S_IXUSR)


def _run(tmp_path: Path, *, local_pass: bool, hq: str | None) -> subprocess.CompletedProcess[str]:
    repo = tmp_path / "repo"
    script = repo / "scripts" / "release" / "gate_passed.sh"
    script.parent.mkdir(parents=True)
    _ = shutil.copy2(_SCRIPT, script)
    _executable(repo / "scripts" / "quality" / "gate.sh", f"exit {0 if local_pass else 1}")
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    for tool in ("bash", "dirname", "mktemp", "grep", "sed", "rm"):
        found = shutil.which(tool)
        assert found is not None
        (bin_dir / tool).symlink_to(found)
    if hq is not None:
        _executable(bin_dir / "hq", hq)
    env = {"PATH": str(bin_dir), "HOME": str(tmp_path)}
    return subprocess.run(  # noqa: S603 - fixed argv of the script under test, no shell
        [str(script)], cwd=repo, env=env, capture_output=True, text=True, check=False
    )


_HQ_CACHED_OK: Final[str] = (
    '[[ "$1" == q-gate-cached ]] || exit 9\nprintf "CACHED=abc1234\\nTREE=t\\nAT=now\\nEXIT=0\\n" >"$2"'
)
_HQ_CACHED_MISS: Final[str] = '[[ "$1" == q-gate-cached ]] || exit 9\nexit 1'


def test_local_record_passes(tmp_path: Path) -> None:
    result = _run(tmp_path, local_pass=True, hq=_HQ_CACHED_MISS)
    assert result.returncode == 0
    assert "local record" in result.stdout


def test_hq_record_passes_when_local_is_missing(tmp_path: Path) -> None:
    result = _run(tmp_path, local_pass=False, hq=_HQ_CACHED_OK)
    assert result.returncode == 0
    assert "HQ record (abc1234)" in result.stdout


def test_no_pass_anywhere_fails(tmp_path: Path) -> None:
    result = _run(tmp_path, local_pass=False, hq=_HQ_CACHED_MISS)
    assert result.returncode == 1
    assert "no pass recorded" in result.stderr


def test_without_hq_only_the_local_record_counts(tmp_path: Path) -> None:
    result = _run(tmp_path, local_pass=False, hq=None)
    assert result.returncode == 1
    assert "no pass recorded" in result.stderr


def test_script_is_executable() -> None:
    assert os.access(_SCRIPT, os.X_OK)
