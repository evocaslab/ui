"""scripts/quality/e2e.py: what the landing runs, and what counts as a green full suite for a release."""

from pathlib import Path
from typing import Final

from e2e import PATH_MAP, QUARANTINE, QUARANTINE_CAP, SLOW, SMOKE, Run, ci_verdict, leg_verdict, select, select_shots

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_SPECS: Final[frozenset[str]] = frozenset(p.name.removesuffix(".spec.ts") for p in (_ROOT / "e2e").glob("*.spec.ts"))
_GREEN: Final[list[tuple[str, str]]] = [("e2e (rest-1)", "success"), ("e2e (rest-2)", "success")]


def test_smoke_is_five_to_ten_existing_specs() -> None:
    assert 5 <= len(set(SMOKE.values())) <= 10
    assert set(SMOKE.values()) <= _SPECS - SLOW


def test_every_mapped_and_slow_spec_exists() -> None:
    assert {name for _, specs in PATH_MAP for name in specs} <= _SPECS - SLOW
    assert SLOW <= _SPECS


def test_every_spec_has_a_place() -> None:
    # A new spec is in the smoke list, in the path map or named slow; otherwise it only ever runs after the landing.
    mapped = {name for _, specs in PATH_MAP for name in specs}
    assert _SPECS - mapped - SLOW - set(SMOKE.values()) == set()


def test_no_change_selects_the_smoke_set() -> None:
    assert select([]) == sorted(set(SMOKE.values()))


def test_changed_source_adds_its_specs() -> None:
    assert "zoom-box" in select(["src/UiZoomBox.vue"])
    assert "dialog-fit" in select(["src/UiFormDialog.vue"])


def test_changed_spec_runs_itself_but_a_slow_one_does_not() -> None:
    assert "app-shell" in select(["e2e/app-shell.spec.ts"])
    assert "visual" not in select(["e2e/visual.spec.ts", "e2e/visual.spec.ts-snapshots/a.png"])


def test_release_data_runs_its_screenshots() -> None:
    assert select_shots(["CHANGELOG.md"]) == ["changelog", "getting-started", "home"]
    assert select_shots(["package.json"]) == ["changelog", "getting-started", "home"]
    assert select_shots(["src/UiZoomBox.vue"]) == []


def test_quarantine_has_a_cap_and_leaves_the_landing_set() -> None:
    assert len(QUARANTINE) <= QUARANTINE_CAP
    assert set(QUARANTINE) <= _SPECS
    assert not set(QUARANTINE) & set(select([]))


def test_flaky_doc_exists() -> None:
    assert (_ROOT / "docs" / "FLAKY_TESTS.md").is_file()


def test_leg_verdict() -> None:
    assert leg_verdict(_GREEN) is True
    assert leg_verdict([*_GREEN, ("e2e (rest-3)", "failure")]) is False
    assert leg_verdict([*_GREEN, ("e2e (rest-3)", "cancelled")]) is None
    # A pull request or a docs-only push skips the suite: its green `gate` is no record.
    assert leg_verdict([("checks", "success"), ("gate", "success"), ("e2e", "skipped")]) is None


def test_no_run_is_not_a_pass() -> None:
    assert ci_verdict([], lambda _: [])[0] is False
    assert ci_verdict([Run(1, "in_progress")], lambda _: _GREEN)[0] is False


def test_newest_run_that_ran_the_suite_decides() -> None:
    jobs = {1: _GREEN, 2: [("e2e (rest-1)", "failure")], 3: [("e2e", "skipped")]}
    assert ci_verdict([Run(1, "completed"), Run(2, "completed")], jobs.__getitem__)[0] is False
    assert ci_verdict([Run(1, "completed"), Run(3, "completed")], jobs.__getitem__)[0] is True


def test_the_release_asks_for_the_record() -> None:
    hook = _ROOT / "scripts" / "release" / "pre-tag.sh"
    assert hook.stat().st_mode & 0o100
    assert "scripts/quality/e2e.py passed" in hook.read_text(encoding="utf-8")
