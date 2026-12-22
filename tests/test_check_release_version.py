"""Tests for scripts/release/check_release_version.py (the `release-version` prek hook), without git."""

from typing import Final

from check_release_version import newest_tag, problems

_README: Final[str] = "```bash\npnpm add github:evocaslab/ui#v0.73.0\n```\n"
_TAGS: Final[list[str]] = ["v0.9.0", "v0.72.0", "v0.73.0", "not-a-tag"]


def test_all_three_agree() -> None:
    assert problems(_README, "0.73.0", _TAGS) == []


def test_readme_pin_behind_package_fails() -> None:
    assert problems(_README.replace("0.73.0", "0.72.0"), "0.73.0", _TAGS) == [
        "README pins v0.72.0 but package.json is 0.73.0",
    ]


def test_missing_install_line_fails() -> None:
    assert problems("# ui\n", "0.73.0", _TAGS) == ["README has no install line `github:evocaslab/ui#vX.Y.Z`"]


def test_package_behind_newest_tag_fails() -> None:
    readme = _README.replace("0.73.0", "0.72.0")
    assert problems(readme, "0.72.0", _TAGS) == ["newest tag is v0.73.0 but package.json is 0.72.0"]


def test_release_in_preparation_passes() -> None:
    readme = _README.replace("0.73.0", "0.74.0")
    assert problems(readme, "0.74.0", _TAGS) == []


def test_tags_compare_numerically() -> None:
    assert newest_tag(["v0.9.0", "v0.10.0"]) == (0, 10, 0)


def test_no_tags_passes() -> None:
    assert problems(_README, "0.73.0", []) == []


def test_bad_package_version_fails() -> None:
    assert problems(_README, "next", _TAGS) == ["package.json version 'next' is not X.Y.Z"]
