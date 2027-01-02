#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = []
# ///
"""Print the parts a release should look at: used by no app, and experiments past their end date.

Usage:
    uv run --script scripts/release/part_report.py

It reads docs/components.json (status and since), docs/app-use.json (apps per part, written by
`just q-app-copies --format use`), CHANGELOG.md (release dates) and `ends:` of src/<Component>.why.md.
An experiment ends 60 days after its `since` release, or on the date its record names (docs/lifecycle.md).
It only prints: nothing is deprecated here, and it always exits 0 when the files can be read.
"""

import json
import re
import sys
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from pathlib import Path
from typing import Final, cast

EXPERIMENT_DAYS: Final[int] = 60
# A second app is the entry test of `stable`: with it, an experiment is waiting for promotion, not ending.
PROVEN_APPS: Final[int] = 2

_RELEASE_RE: Final[re.Pattern[str]] = re.compile(r"^## \[(\d+\.\d+\.\d+)\] - (\d{4}-\d{2}-\d{2})", re.MULTILINE)
_ENDS_RE: Final[re.Pattern[str]] = re.compile(r"^ends:\s*[\"']?(\d{4}-\d{2}-\d{2})", re.MULTILINE)


@dataclass(frozen=True)
class Part:
    name: str
    status: str
    since: str


def release_dates(changelog: str) -> dict[str, date]:
    return {version: date.fromisoformat(day) for version, day in _RELEASE_RE.findall(changelog)}


def end_date(part: Part, record: str, dates: Mapping[str, date]) -> date | None:
    """Return when the experiment ends; None while its first release has no date yet."""
    named = _ENDS_RE.search(record)
    if named is not None:
        return date.fromisoformat(named.group(1))
    version = part.since if part.since.count(".") > 1 else f"{part.since}.0"
    released = dates.get(version)
    return None if released is None else released + timedelta(days=EXPERIMENT_DAYS)


def read_parts(root: Path) -> list[Part]:
    data = cast("dict[str, list[dict[str, str]]]", json.loads((root / "docs/components.json").read_text("utf-8")))
    return [Part(item["name"], item["status"], item["since"]) for item in data["components"]]


def report(root: Path, today: date) -> str:
    parts = read_parts(root)
    use_file = root / "docs/app-use.json"
    use = cast("dict[str, object]", json.loads(use_file.read_text("utf-8")))
    counts = cast("dict[str, int]", use["use"])
    unused = [part.name for part in parts if counts.get(part.name) == 0]
    uncounted = [part.name for part in parts if part.name not in counts]
    dates = release_dates((root / "CHANGELOG.md").read_text("utf-8"))
    past: list[str] = []
    for part in parts:
        if part.status != "experimental" or counts.get(part.name, 0) >= PROVEN_APPS:
            continue
        ends = end_date(part, (root / "src" / f"{part.name}.why.md").read_text("utf-8"), dates)
        if ends is not None and ends < today:
            past.append(f"{part.name} (ended {ends.isoformat()}, {counts.get(part.name, 0)} apps)")
    lines = [
        f"Parts used by no app: {len(unused)} of {len(parts)} ({use['apps']} apps counted on {use['counted']})",
        *(f"  {name}" for name in unused),
        f"Experiments past their end date: {len(past)}",
        *(f"  {line}" for line in past),
    ]
    if uncounted:
        lines.append(f"Not counted yet (new since the count): {', '.join(uncounted)}")
    return "\n".join(lines) + "\n"


def main() -> None:
    root = Path(__file__).resolve().parents[2]
    sys.stdout.write(report(root, datetime.now(UTC).date()))


if __name__ == "__main__":
    main()
