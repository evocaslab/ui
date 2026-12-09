"""The private-names guard, with made-up names: real ones never appear in this repo."""

from pathlib import Path

import pytest
from check_private_names import findings, load_names, message_places

_NAMES = ["acme-widgets", "blue river"]


@pytest.mark.parametrize("text", ["for Acme-Widgets", "acme_widgets", "the acmewidgets app", "BlueRiver"])
def test_spellings_of_a_name_are_found(text: str) -> None:
    assert findings([("here", text)], _NAMES) == ["here"]


def test_clean_text_passes_and_blank_names_match_nothing() -> None:
    assert findings([("here", "a consumer app")], [*_NAMES, "", " - "]) == []


def test_message_skips_comments_and_the_verbose_diff() -> None:
    text = "fix: x\n# on branch acme-widgets\n# ------------------------ >8 ------------------------\n+acme-widgets\n"
    assert findings(message_places(text), _NAMES) == []
    assert findings(message_places("fix: x\n\nfor acme-widgets\n"), _NAMES) == ["commit message line 3"]


def test_no_list_is_none(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("PRIVATE_NAMES_FILE", str(tmp_path / "absent"))
    assert load_names() is None
    _ = (tmp_path / "names").write_text("acme-widgets\n\n", encoding="utf-8")
    monkeypatch.setenv("PRIVATE_NAMES_FILE", str(tmp_path / "names"))
    assert load_names() == ["acme-widgets"]
