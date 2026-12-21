"""Tests for scripts/release/check_version_pin.py (README pin, package.json and newest tag agree), without git."""

from typing import Final

from check_version_pin import newest_tag, problems

_README: Final[str] = "# ui\n\n```bash\npnpm add github:evocaslab/ui#v0.66.1\n```\n"
_TAGS: Final[list[str]] = ["v0.9.0", "v0.66.0", "v0.66.1", "not-a-version"]


def test_all_three_agree_passes() -> None:
    assert problems(_README, "0.66.1", _TAGS) == []


def test_readme_pin_behind_package_fails() -> None:
    assert problems(_README, "0.67.0", _TAGS) == ["README install line pins v0.66.1, package.json is 0.67.0"]


def test_package_behind_newest_tag_fails() -> None:
    assert problems(_README, "0.66.0", _TAGS) == [
        "README install line pins v0.66.1, package.json is 0.66.0",
        "newest tag is v0.66.1, package.json is 0.66.0",
    ]


def test_release_prepared_before_its_tag_passes() -> None:
    readme = _README.replace("0.66.1", "0.67.0")
    assert problems(readme, "0.67.0", _TAGS) == []


def test_missing_install_line_fails() -> None:
    assert problems("# ui\n", "0.66.1", _TAGS) == ["README has no `pnpm add github:evocaslab/ui#vX.Y.Z` install line"]


def test_no_tags_skips_the_tag_part() -> None:
    assert problems(_README, "0.66.1", []) == []


def test_newest_tag_compares_numbers_not_text() -> None:
    assert newest_tag(["v0.9.0", "v0.10.0", "v0.2.0"]) == "0.10.0"
