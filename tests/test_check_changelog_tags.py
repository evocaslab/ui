"""Tests for scripts/release/check_changelog_tags.py (the `changelog-tags` prek hook), without git."""

from typing import Final

from check_changelog_tags import problems

_TAGGED: Final[str] = (
    "# Changelog\n\n## [Unreleased]\n\n## [0.2.0] - 2026-11-26\n\n- Added B.\n\n## [0.1.0] - 2026-11-20\n\n- Added A.\n"
)


def _problems(text: str, tags: dict[str, str]) -> list[str]:
    return problems(text, tags.get)


def test_unchanged_released_sections_pass() -> None:
    assert _problems(_TAGGED, {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}) == []


def test_new_unreleased_entry_passes() -> None:
    text = _TAGGED.replace("## [Unreleased]\n", "## [Unreleased]\n\n- Added C.\n")
    assert _problems(text, {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}) == []


def test_changed_released_section_fails() -> None:
    text = _TAGGED.replace("- Added B.\n", "- Added B.\n- Added C.\n")
    assert _problems(text, {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}) == [
        "[0.2.0]: differs from tag v0.2.0; move the new entry under ## [Unreleased]",
    ]


def test_untagged_version_is_skipped() -> None:
    text = _TAGGED.replace("## [Unreleased]\n", "## [Unreleased]\n\n## [0.3.0] - 2026-11-27\n\n- Added C.\n")
    assert _problems(text, {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}) == []


def test_entry_slid_into_a_released_but_untagged_section_fails() -> None:
    # The release merged into the base branch, its tag not made yet: a union merge put the entry under it.
    text = _TAGGED.replace("- Added B.\n", "- Added B.\n- Added C.\n")
    assert problems(text, {"v0.1.0": _TAGGED}.get, _TAGGED) == [
        "[0.2.0]: differs from the base branch; move the new entry under ## [Unreleased]",
    ]


def test_release_in_preparation_is_not_on_the_base_yet() -> None:
    text = _TAGGED.replace("## [Unreleased]\n", "## [Unreleased]\n\n## [0.3.0] - 2026-11-27\n\n- Added C.\n")
    assert problems(text, {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}.get, _TAGGED) == []


def test_section_missing_at_tag_fails() -> None:
    assert _problems(_TAGGED, {"v0.1.0": _TAGGED, "v0.2.0": "# Changelog\n"}) == [
        "[0.2.0]: tag v0.2.0 has no such section in its CHANGELOG.md",
    ]


def test_trailing_blank_lines_are_ignored() -> None:
    assert _problems(_TAGGED + "\n\n", {"v0.1.0": _TAGGED, "v0.2.0": _TAGGED}) == []


def test_compare_link_footer_belongs_to_no_section() -> None:
    at_v010 = _TAGGED + "\n[Unreleased]: https://example.org/compare/v0.1.0...HEAD\n"
    now = _TAGGED + "\n[Unreleased]: https://example.org/compare/v0.2.0...HEAD\n[0.2.0]: https://example.org/x\n"
    assert _problems(now, {"v0.1.0": at_v010, "v0.2.0": _TAGGED}) == []
