"""scripts/quality/e2e.py: what the landing runs, and what counts as a green full suite for a release."""

from pathlib import Path
from typing import Final

from e2e import (
    CANARY_PAGE,
    DOCS_ONLY,
    PATH_MAP,
    QUARANTINE,
    QUARANTINE_CAP,
    SLOW,
    SMOKE,
    Ci,
    Run,
    awaited,
    ci_verdict,
    leg_verdict,
    select,
    select_shots,
    select_walk,
)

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


def test_changed_demo_page_runs_its_own_shots_and_walk() -> None:
    changed = ["demo/examples/TextRulesExample.vue", "demo/src/BrandKitsPage.vue"]
    assert select_shots(changed) == ["brand-kits", "text-rules"]
    assert select_walk(changed) == ["brand-kits", "text-rules"]
    # No page of that name, so no shot to ask Playwright for.
    assert select_walk(["demo/examples/NoSuchThingExample.vue"]) == []


def test_focus_css_walks_the_canary_page() -> None:
    assert select_walk(["src/focus.css"]) == [CANARY_PAGE]
    assert (_ROOT / "demo" / "examples" / "CollapsibleExample.vue").is_file()


def test_list_source_runs_the_list_keys() -> None:
    assert "a11y-keys-data" in select(["src/lists/useList.ts"])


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


def test_demo_frame_styles_run_the_shell_shots() -> None:
    for path in ("demo/src/App.vue", "src/theme/theme.css", "src/shell/shell.css"):
        assert "shell-matrix" in select([path])
    assert {"shell-matrix", "pins-phone"} <= set(select(["demo/src/DemoPage.vue"]))


_RUNNING: Final[list[Run]] = [Run(1, "in_progress")]
_DONE: Final[list[Run]] = [Run(1, "completed")]
_SKIPPED: Final[list[tuple[str, str]]] = [("e2e", "skipped")]


def _ci(
    seen: dict[str, list[list[Run]]],
    jobs: list[tuple[str, str]],
    parents: dict[str, str] | None = None,
    pauses: list[None] | None = None,
) -> Ci:
    """Serve each commit's run lists one poll after another, the last one for good."""

    def runs(sha: str) -> list[Run]:
        return seen[sha].pop(0) if len(seen[sha]) > 1 else seen[sha][0]

    def jobs_of(run_id: int) -> list[tuple[str, str]]:
        del run_id
        return jobs

    return Ci(runs, jobs_of, (parents or {}).get, lambda: None if pauses is None else pauses.append(None))


def test_waits_for_a_run_to_appear_and_finish() -> None:
    pauses: list[None] = []
    ci = _ci({"a": [[], _RUNNING, _DONE]}, _GREEN, pauses=pauses)
    assert awaited("a", ci, polls=5, docs_carry=False)[0] is True
    assert len(pauses) == 2


def test_the_wait_ends() -> None:
    pauses: list[None] = []
    assert awaited("a", _ci({"a": [_RUNNING]}, _GREEN, pauses=pauses), polls=3, docs_carry=True)[0] is False
    assert len(pauses) == 3


def test_a_finished_red_run_is_not_waited_for() -> None:
    pauses: list[None] = []
    ci = _ci({"a": [_DONE]}, [("e2e (rest-1)", "failure")], {"a": "b"}, pauses)
    assert awaited("a", ci, polls=3, docs_carry=True)[0] is False
    assert not pauses


def test_only_docs_carry_reads_the_parent_of_a_docs_commit() -> None:
    def jobs(run_id: int) -> list[tuple[str, str]]:
        return _SKIPPED if run_id == 2 else _GREEN

    ci = _ci({"docs": [[Run(2, "completed")]], "code": [_DONE]}, [], {"docs": "code"})._replace(jobs=jobs)
    assert awaited("docs", ci, polls=0, docs_carry=True)[0] is True
    assert awaited("docs", ci, polls=0, docs_carry=False)[0] is False


def test_docs_only_means_what_ci_skips() -> None:
    check = (_ROOT / ".github" / "workflows" / "check.yml").read_text(encoding="utf-8")
    assert f"grep -v -E '{DOCS_ONLY}'" in check


def test_the_deploy_and_the_release_build_ask_for_the_record() -> None:
    for name, job in (("pages.yml", "needs: [build, record]"), ("release.yml", "needs: record")):
        workflow = (_ROOT / ".github" / "workflows" / name).read_text(encoding="utf-8")
        assert "scripts/quality/e2e.py passed --wait" in workflow
        assert job in workflow


def test_the_release_asks_for_the_record() -> None:
    hook = _ROOT / "scripts" / "release" / "pre-tag.sh"
    assert hook.stat().st_mode & 0o100
    assert "scripts/quality/e2e.py passed" in hook.read_text(encoding="utf-8")
