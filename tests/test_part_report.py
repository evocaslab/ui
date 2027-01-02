"""`scripts/release/part_report.py` names the parts no app uses and the experiments past their end date."""

import json
from datetime import date
from pathlib import Path
from typing import Final

from part_report import report

_TODAY: Final[date] = date(2027, 6, 1)


def _repo(root: Path) -> None:
    parts = [
        ("UiUsed", "stable", "0.1.0"),
        ("UiUnused", "stable", "0.1.0"),
        ("UiOldTrial", "experimental", "0.1"),
        ("UiNewTrial", "experimental", "0.2.0"),
        ("UiProven", "experimental", "0.1.0"),
        ("UiDated", "experimental", "0.1.0"),
        ("UiUnreleased", "experimental", "0.3.0"),
    ]
    (root / "docs").mkdir()
    (root / "src").mkdir()
    components = [{"name": name, "status": status, "since": since} for name, status, since in parts]
    _ = (root / "docs/components.json").write_text(json.dumps({"components": components}), encoding="utf-8")
    use = {"UiUsed": 3, "UiUnused": 0, "UiOldTrial": 1, "UiNewTrial": 1, "UiProven": 2, "UiDated": 1}
    _ = (root / "docs/app-use.json").write_text(
        json.dumps({"counted": "2027-05-30", "apps": 3, "use": use}),
        encoding="utf-8",
    )
    changelog = "## [Unreleased]\n\n## [0.2.0] - 2027-05-20\n\n## [0.1.0] - 2027-01-01\n"
    _ = (root / "CHANGELOG.md").write_text(changelog, encoding="utf-8")
    for name, _status, _since in parts:
        ends = 'ends: "2027-07-01"\n' if name == "UiDated" else ""
        _ = (root / f"src/{name}.why.md").write_text(f"---\n{ends}---\n", encoding="utf-8")


def test_report_lists_unused_parts_and_ended_experiments(tmp_path: Path) -> None:
    _repo(tmp_path)

    assert report(tmp_path, _TODAY) == (
        "Parts used by no app: 1 of 7 (3 apps counted on 2027-05-30)\n"
        "  UiUnused\n"
        "Experiments past their end date: 1\n"
        "  UiOldTrial (ended 2027-03-02, 1 apps)\n"
        "Not counted yet (new since the count): UiUnreleased\n"
    )


def test_report_deprecates_nothing(tmp_path: Path) -> None:
    _repo(tmp_path)
    before = {path: path.read_bytes() for path in sorted(tmp_path.rglob("*")) if path.is_file()}

    _ = report(tmp_path, _TODAY)

    assert {path: path.read_bytes() for path in sorted(tmp_path.rglob("*")) if path.is_file()} == before
