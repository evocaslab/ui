"""`app_copies.py --format use` counts the apps per part and never names an app (the file is in a public repo)."""

import json
from datetime import date

from app_copies import AppReport, render_use


def test_use_counts_apps_per_part_and_names_none() -> None:
    reports = [
        AppReport(name="secret-alpha", kit_version="v0.1.0", shared_used=("UiBanner", "UiTabs"), copies=()),
        AppReport(name="secret-beta", kit_version="v0.1.0", shared_used=("UiBanner", "notInCatalog"), copies=()),
    ]

    text = render_use(reports, frozenset({"UiBanner", "UiTabs", "UiMap"}), date(2027, 1, 2))

    assert json.loads(text) == {"counted": "2027-01-02", "apps": 2, "use": {"UiBanner": 2, "UiMap": 0, "UiTabs": 1}}
    assert "secret" not in text
