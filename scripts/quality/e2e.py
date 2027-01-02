#!/usr/bin/env -S uv run --script
# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Browser tests by tier: the landing runs a smoke set, the release needs a recorded green full run.

Usage: scripts/quality/e2e.py list     the specs the landing gate would run for this branch
       scripts/quality/e2e.py run      smoke + the specs mapped to the changed paths (`just q-e2e`; gate and PR check)
       scripts/quality/e2e.py full     the whole Playwright suite; a green run on a clean tree is recorded
       scripts/quality/e2e.py passed   exit 0 only when the full suite is green for this tree (the release needs it):
                                       a local `full` record, or a check.yml run of this commit with every e2e leg green
         --wait MINUTES                wait that long for the commit's CI run to finish (pages.yml, release.yml)
         --docs-carry                  a docs-only commit, which CI does not test, takes its first parent's record
                                       (pages.yml)
Changed paths are the diff against the merge base with origin/main plus untracked files. Without a merge base `run`
runs the whole suite. HQ practices/gate-tiers.md; this repo's tiers: AGENTS.md "Dev flow".
"""

import os
import re
import subprocess
import time
from collections.abc import Callable, Iterable, Sequence
from datetime import UTC, datetime
from pathlib import Path
from typing import Annotated, Final, NamedTuple

import typer

# The named smoke journeys (5 to 10), each one spec file. Review the list when a journey is added.
SMOKE: Final[dict[str, str]] = {
    "find a component through the docs menu and search": "docs-nav",
    "header: skip link, theme menu, deep link": "site-header",
    "open a dialog and get the focus back": "native-dialog",
    "pick a date with the keyboard": "date-calendar",
    "use a list on a phone": "list-phone",
    "read a chart with the keyboard": "chart",
    "open the user panel on desktop and phone": "user-panel",
    "the framework-free static layer": "static-layer",
}

# Suites that open every demo page: never picked by a path at the landing. They run on main, nightly and in `full`.
SLOW: Final[frozenset[str]] = frozenset(
    {
        "a11y-audit",
        "a11y-keys",
        "a11y-keys-account",
        "a11y-keys-dialogs",
        "a11y-keys-forms",
        "a11y-keys-lists",
        "a11y-keys-shell",
        "a11y-keys-status",
        "axe",
        "forced-colors",
        "phone-width",
        "reduced-motion",
        "repainted",
        "visual",
        "worst-case",
    },
)

# Changed path (regex) to the specs that look at it.
PATH_MAP: Final[tuple[tuple[str, tuple[str, ...]], ...]] = (
    (
        r"^src/static/|^demo/static-|^src/(pages/pages|actions)\.css$",
        ("static-layer", "static-parts", "static-pages", "static-prefs"),
    ),
    (r"^src/(diagram/|UiDiagram)|^src/static/diagram|^demo/static-diagram|^demo/data/diagram-", ("static-diagram",)),
    (r"^src/(chart/|UiChart|static/chart)", ("chart", "chart-hover")),
    (
        r"^src/testing/plainElements|^src/static/(tokens|parts|pages|site)\.css$|^demo/static-(home|reading)",
        ("plain-elements",),
    ),
    (r"^src/testing/pageWalk", ("page-walk",)),
    (
        r"^src/(layers|actions|lists/lists|forms/fields|tabs|collapsible)\.css$|^demo/(app-styles|fixtures/)",
        ("app-styles",),
    ),
    (
        r"^src/(lists/|UiList|UiDataTable|UiFiltersPanel|UiSavedViewsMenu|UiManageViewsDialog|UiColumnsMenu|UiViewMenu)",
        (
            "list-bulk-bar",
            "manage-views",
            "list-own-width",
            "list-phone",
            "list-rows",
            "list-toolbar",
            "list-toolbar-compact",
            "list-toolbar-contrast",
            "list-toolbar-even",
            "list-toolbar-panel",
            "list-toolbar-zones",
            "list-view-button",
            "list-widget",
            "pager-gap",
            "pinned-list",
            "saved-view-auto-refresh",
            "saved-views-menu",
            "a11y-keys-data",
            "menus-pass",
        ),
    ),
    (
        r"^src/(app/|nav/|shell/appShell\.css$|UiAppShell|UiNav|UiUserMenu)",
        ("app-shell", "shell-footer-inside", "shell-matrix", "user-panel", "menus-pass"),
    ),
    # The current menu entry's colours: the menu's CSS and what the theme presets feed into it.
    (r"^src/(nav/|theme/|UiNav)", ("nav-current-contrast",)),
    (r"^src/(dialogs/|dialog|\w*Dialog)", ("dialog-action-row", "dialog-fit", "form-dialog-actions", "native-dialog")),
    (r"^src/(shell/clipboard|UiCopyButton)", ("copy-fallback-modal",)),
    (r"^src/UiDate", ("date-calendar",)),
    (
        r"^src/(forms/|UiTextField|UiSelectField|UiComboboxField)",
        ("field-button-row", "field-error-space", "field-focus-ring", "filled-label-contrast", "select-field"),
    ),
    (r"^src/(focus|base|vuetify)\.css$|^demo/(fixtures/|vuetify-fields)", ("vuetify-field-focus-ring",)),
    (r"^src/(actions\.css|tokens\.css|UiActionButton|static/site\.css)", ("button-contrast",)),
    (r"^src/(forms/|actions\.css|files/|UiTextField|UiSelectField|UiFileInput|UiActionButton)", ("text-fit",)),
    (r"^src/(UiMultiSelectField|UiNumberField|forms/(multiSelect|number|useField))", ("form-controls",)),
    (r"^src/forms/useFieldPopover", ("date-calendar",)),
    (r"^src/UiQuantityField", ("quantity-field",)),
    (r"^src/(UiTemplateField|forms/templateField|template/)|^demo/examples/TemplateField", ("a11y-keys-template",)),
    (r"^src/(UiCheckboxField|forms/checkbox)", ("checkbox-field",)),
    (
        r"^src/(map/|UiMap|UiPointPicker|UiAddressSearch|forms/addressSearch)|^demo/data/tiles",
        ("map-picker", "full-pages"),
    ),
    (r"^src/(UiHelpHint|helpHint|helpMedia)", ("help-hint-media",)),
    (r"^src/(UiAuditLog|auditLog)", ("audit-log-phone",)),
    (
        r"^src/(signIn/|UiAuthCard|UiSignInFlow|UiTotpSetup|UiTextField|UiPasswordField)",
        ("sign-in-auto-submit", "passkey-autofill"),
    ),
    (r"^src/credentials/webauthn", ("passkey-autofill",)),
    (r"^src/(UiPin|pin)", ("pins-phone",)),
    # Pins wired into the menu, the palette and a list page.
    (r"^src/(UiPin|pin|shell/pinnedPages|UiAppShell)|^demo/examples/PinnedListExample", ("pinned-list",)),
    (r"^src/UiZoomBox", ("zoom-box",)),
    (r"^src/(dashboard/|UiDashboard)|^demo/examples/Dashboard", ("dashboard",)),
    (r"^src/(UiSplit|UiListDetail|layouts/)", ("full-pages", "full-pages-keys")),
    (r"^src/(UiBrand|shell/shell\.css$)|^demo/examples/BrandExample", ("brand",)),
    (r"^src/(brand|tokens|lists/lists)\.css$|^demo/(brandKits|src/BrandKitsPage|src/brand/)", ("brand-list",)),
    (r"^src/(UiCommandPalette|shell/shell\.css$)", ("palette-phone", "palette-look", "menus-pass")),
    (r"^src/(nav/|UiNav)", ("nav-labels",)),
    (r"^src/(UiContext|contextActions)", ("context-actions",)),
    (r"^src/(UiAppearance|UiThemePanel|UiContext|contextActions|theme/appearance)", ("appearance",)),
    (r"^src/(UiCollapsible|collapsible)", ("collapsible-align",)),
    (r"^src/(UiTooltip|tooltip)|^demo/examples/TooltipExample", ("tooltip-placement",)),
    (r"^demo/(highlight|src/CodeBlock)", ("code-highlight",)),
    (r"^demo/(src/|registry|search|catalog)", ("docs-nav", "site-header", "example-popups")),
    (
        r"^demo/(full/|src/(App\.vue|HomePage\.vue|fullPages\.ts|router\.ts)$)|^e2e/axeRun\.ts$",
        ("full-pages", "full-pages-keys"),
    ),
    (r"^demo/(src/App\.vue|examples/(FieldRules|ListEngine|Theme|UrlState)Example)", ("demo-plain-inputs",)),
    (r"^demo/(src/App|examples/)|^src/(lists/lists|shell/shell|forms/fields|theme/theme)\.css$", ("demo-spacing",)),
    # shell-matrix shoots the demo's frame: the demo's global styles and the shell's and theme's CSS move it.
    (r"^demo/src/(App|DemoPage)\.vue$|^src/(shell/shell|theme/theme)\.css$", ("shell-matrix",)),
    (r"^demo/src/DemoPage\.vue$", ("pins-phone",)),
)

# Pages of the slow `visual` suite that show a release's own data (CHANGELOG.md, the package version): a changed path
# runs only these shots at the landing, so a release cannot turn main's `e2e` red on a stale baseline.
VISUAL_SPEC: Final[str] = "visual"
SHOT_MAP: Final[tuple[tuple[str, tuple[str, ...]], ...]] = (
    (
        r"^(CHANGELOG\.md|package\.json|demo/changelog\.ts|demo/src/ChangelogPage\.vue)$",
        ("changelog", "home", "getting-started"),
    ),
)

# A changed demo page (its example, or a page of its own) runs that page's `visual` shots and keyboard walk at the
# landing, although both suites are slow: stale baselines and a page's own Tab order were what only main found.
_PAGE_SOURCE: Final[re.Pattern[str]] = re.compile(r"^demo/(?:examples/(\w+)Example|src/(\w+)Page)\.vue$")
# A lost focus ring in the global CSS breaks the walk of every page, so one canary page shows it.
_FOCUS_CSS: Final[re.Pattern[str]] = re.compile(r"^src/(focus|base)\.css$")
CANARY_PAGE: Final[str] = "collapsible"
WALK_SPEC: Final[str] = "a11y-audit"
_BASELINES: Final[Path] = Path(__file__).resolve().parents[2] / "e2e" / f"{VISUAL_SPEC}.spec.ts-snapshots"

# The quarantine lane (HQ practices/testing.md): a spec failing over 10 % of runs is listed here with its backlog item
# and date. It is left out of the landing set, `just q-e2e-quarantine` still runs it, and the list has a cap.
QUARANTINE: Final[dict[str, str]] = {}
QUARANTINE_CAP: Final[int] = 3

_OWN_SPEC: Final[re.Pattern[str]] = re.compile(r"^e2e/([\w-]+)\.spec\.ts")
_WORKFLOW: Final[str] = "check.yml"
_LEG_PREFIX: Final[str] = "e2e ("
_RED: Final[frozenset[str]] = frozenset({"failure", "timed_out", "startup_failure"})
_NO_SUITE: Final[str] = "no finished CI run of this commit ran the full suite"
# What check.yml's `scope` job calls docs only (tests/test_e2e_tiers.py keeps the two equal).
DOCS_ONLY: Final[str] = r"(\.md$|^docs/)"
_POLL_SECONDS: Final[int] = 30


class Run(NamedTuple):
    run_id: int
    status: str


class Ci(NamedTuple):
    """What `awaited` reads: a commit's runs, a run's jobs, a docs-only commit's first parent, and the pause."""

    runs: Callable[[str], Sequence[Run]]
    jobs: Callable[[int], Sequence[tuple[str, str]]]
    docs_parent: Callable[[str], str | None]
    pause: Callable[[], None]


def select(changed: Iterable[str]) -> list[str]:
    """Spec names for the landing: the smoke journeys plus what the changed paths map to."""
    chosen = set(SMOKE.values())
    for path in changed:
        own = _OWN_SPEC.match(path)
        if own is not None and own.group(1) not in SLOW:
            chosen.add(own.group(1))
        for pattern, specs in PATH_MAP:
            if re.search(pattern, path):
                chosen.update(specs)
    return sorted(chosen - QUARANTINE.keys())


def select_pages(changed: Iterable[str]) -> set[str]:
    """Slugs of the demo pages whose own source changed; only pages that have a screenshot baseline."""
    names = (match.group(1) or match.group(2) for path in changed if (match := _PAGE_SOURCE.match(path)))
    slugs = (re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower() for name in names)
    return {slug for slug in slugs if (_BASELINES / f"{slug}-light-linux.png").is_file()}


def select_walk(changed: Sequence[str]) -> list[str]:
    """Page slugs whose keyboard walk the landing runs."""
    canary = {CANARY_PAGE} if any(_FOCUS_CSS.match(path) for path in changed) else set[str]()
    return sorted(select_pages(changed) | canary)


def select_shots(changed: Sequence[str]) -> list[str]:
    """Page slugs of the visual suite whose screenshot the changed paths can move."""
    slugs = select_pages(changed)
    for path in changed:
        for pattern, pages in SHOT_MAP:
            if re.search(pattern, path):
                slugs.update(pages)
    return sorted(slugs)


def leg_verdict(jobs: Iterable[tuple[str, str]]) -> bool | None:
    """Judge one run by its (job name, conclusion) pairs: True green, False red, None when it did not run the suite."""
    legs = [conclusion for name, conclusion in jobs if name.startswith(_LEG_PREFIX)]
    if any(conclusion in _RED for conclusion in legs):
        return False
    if legs and all(conclusion == "success" for conclusion in legs):
        return True
    return None


def ci_verdict(runs: Iterable[Run], jobs_of: Callable[[int], Sequence[tuple[str, str]]]) -> tuple[bool, str]:
    """Take the newest finished run that ran the whole suite; no such run is not a pass."""
    for run in sorted(runs, reverse=True):
        if run.status != "completed":
            continue
        verdict = leg_verdict(jobs_of(run.run_id))
        if verdict is not None:
            return verdict, f"CI run {run.run_id} is {'green' if verdict else 'red'}"
    return False, _NO_SUITE


def awaited(sha: str, ci: Ci, *, polls: int, docs_carry: bool) -> tuple[bool, str]:
    """`ci_verdict` for a commit, pausing up to `polls` times while its run is missing or unfinished.

    With `docs_carry`, a commit whose finished runs skipped the suite and that changed only docs against its first
    parent is judged by that parent.
    """
    while True:
        runs = ci.runs(sha)
        green, why = ci_verdict(runs, ci.jobs)
        if green:
            return True, why
        pending = not runs or any(run.status != "completed" for run in runs)
        if pending and polls > 0:
            polls -= 1
            ci.pause()
            continue
        if docs_carry and not pending and why == _NO_SUITE and (parent := ci.docs_parent(sha)) is not None:
            sha = parent
            continue
        return False, why


def _output(*argv: str) -> str:
    return subprocess.run(argv, capture_output=True, text=True, check=True).stdout.strip()  # noqa: S603 - fixed tools, no shell


def _changed() -> list[str] | None:
    try:
        base = _output("git", "merge-base", "origin/main", "HEAD")
    except subprocess.CalledProcessError:
        return None
    tracked = _output("git", "diff", "--name-only", "--no-renames", base)
    untracked = _output("git", "ls-files", "--others", "--exclude-standard")
    return [*tracked.splitlines(), *untracked.splitlines()]


def _clean_tree() -> str | None:
    return None if _output("git", "status", "--porcelain") else _output("git", "rev-parse", "HEAD^{tree}")


def _record(tree: str) -> Path:
    common = _output("git", "rev-parse", "--path-format=absolute", "--git-common-dir")
    return Path(common) / "quality-passed" / f"e2e-{tree}"


def _playwright(specs: Sequence[str], *extra: str) -> int:
    files = [f"e2e/{name}.spec.ts" for name in specs]
    argv = ["pnpm", "exec", "playwright", "test", *files, *extra]
    # The screenshot baselines are made in the pinned browser image (e2e/playwright-image.env): the browser runs there
    # unless UI_E2E_BROWSER=host says it already is (the CI job's container) or the run needs no pixel match.
    if os.environ.get("UI_E2E_BROWSER", "image") == "image":
        argv = ["scripts/quality/pw-image.sh", *argv]
    return subprocess.run(argv, check=False).returncode  # noqa: S603 - pnpm from PATH, no shell


def _playwright_shots(shots: Sequence[str]) -> int:
    """The visual shots of these pages only (their titles are "<slug> matches the baseline"); 0 when there are none."""
    if not shots:
        return 0
    pattern = f"(?:{'|'.join(re.escape(slug) for slug in shots)}) matches"
    return _playwright([VISUAL_SPEC], "--grep", pattern)


def _playwright_walk(pages: Sequence[str]) -> int:
    """The keyboard walk of these pages only; 0 when there are none. A guide has shots but no walk."""
    if not pages:
        return 0
    pattern = f"keyboard walk (?:{'|'.join(re.escape(slug) for slug in pages)}):"
    return _playwright([WALK_SPEC], "--grep", pattern, "--pass-with-no-tests")


app = typer.Typer(add_completion=False, no_args_is_help=True, help="Browser tests by tier.")


@app.command("list")
def list_specs() -> None:
    """Print the specs `run` would run."""
    changed = _changed()
    if changed is None:
        typer.echo("full suite (no merge base with origin/main)")
        return
    typer.echo("\n".join(select(changed)))
    typer.echo("\n".join(f"{VISUAL_SPEC} shot: {slug}" for slug in select_shots(changed)))
    typer.echo("\n".join(f"keyboard walk: {slug}" for slug in select_walk(changed)))


@app.command()
def run() -> None:
    """Run the smoke journeys and the specs mapped to the changed paths."""
    changed = _changed()
    specs = [] if changed is None else select(changed)
    shots = [] if changed is None else select_shots(changed)
    walk = [] if changed is None else select_walk(changed)
    typer.echo(f"e2e: {', '.join(specs) if specs else 'full suite (no merge base with origin/main)'}")
    if shots:
        typer.echo(f"e2e: visual shots of {', '.join(shots)}")
    if walk:
        typer.echo(f"e2e: keyboard walk of {', '.join(walk)}")
    code = _playwright(specs)
    raise typer.Exit(code or _playwright_shots(shots) or _playwright_walk(walk))


@app.command()
def quarantine() -> None:
    """Run the quarantined specs; never blocks (exit 0), so a fixed one shows as green here."""
    if not QUARANTINE:
        typer.echo("e2e quarantine: empty")
        return
    typer.echo(f"e2e quarantine: {', '.join(QUARANTINE)}")
    _ = _playwright(list(QUARANTINE))


@app.command()
def full() -> None:
    """Run the whole suite and record a green run of a clean tree."""
    before = _clean_tree()
    code = _playwright([])
    if code == 0 and before is not None and _clean_tree() == before:
        record = _record(before)
        record.parent.mkdir(parents=True, exist_ok=True)
        _ = record.write_text(f"{datetime.now(UTC):%FT%TZ} {_output('git', 'rev-parse', '--short', 'HEAD')}\n")
        typer.echo(f"full e2e pass recorded for tree {before}")
    elif code == 0:
        typer.echo("full e2e pass not recorded: uncommitted changes")
    raise typer.Exit(code)


@app.command()
def passed(
    *,
    wait: Annotated[int, typer.Option(min=0, help="Minutes to wait for the commit's CI run to finish.")] = 0,
    docs_carry: Annotated[
        bool, typer.Option("--docs-carry", help="A docs-only commit takes its parent's record.")
    ] = False,
) -> None:
    """Exit 0 only when the full suite is green for this tree."""
    tree = _clean_tree()
    if tree is None:
        typer.echo("e2e: uncommitted changes", err=True)
        raise typer.Exit(1)
    if _record(tree).is_file():
        typer.echo(f"full e2e: local record ({_record(tree).read_text().strip()})")
        return
    sha = _output("git", "rev-parse", "HEAD")
    try:
        ci = Ci(_runs, _jobs, _docs_parent, lambda: time.sleep(_POLL_SECONDS))
        green, why = awaited(sha, ci, polls=wait * 60 // _POLL_SECONDS, docs_carry=docs_carry)
    except (OSError, subprocess.CalledProcessError) as error:
        green, why = False, f"cannot read CI runs ({type(error).__name__})"
    if green:
        typer.echo(f"full e2e: {why}")
        return
    typer.echo(
        f"e2e: no green full suite for {sha[:7]}: {why}. Run it in CI (`gh workflow run {_WORKFLOW} --ref main`) "
        "or here (`just q-e2e-full`).",
        err=True,
    )
    raise typer.Exit(1)


def _runs(sha: str) -> list[Run]:
    listed = _output(
        "gh", "run", "list", "--workflow", _WORKFLOW, "--commit", sha, "--limit", "50",
        "--json", "databaseId,status", "--jq", r'.[] | "\(.databaseId) \(.status)"',
    )  # fmt: skip
    return [Run(int(run_id), status) for run_id, status in (line.split(" ", 1) for line in listed.splitlines())]


def _docs_parent(sha: str) -> str | None:
    """Give the first parent of a commit that changed only docs against it, else None (needs the history)."""
    changed = _output("git", "diff", "--name-only", "--no-renames", f"{sha}^1", sha).splitlines()
    if all(re.search(DOCS_ONLY, path) for path in changed):
        return _output("git", "rev-parse", f"{sha}^1")
    return None


def _jobs(run_id: int) -> list[tuple[str, str]]:
    viewed = _output(
        "gh", "run", "view", str(run_id), "--json", "jobs", "--jq", r'.jobs[] | "\(.conclusion)\t\(.name)"',
    )  # fmt: skip
    return [(name, conclusion) for conclusion, name in (line.split("\t", 1) for line in viewed.splitlines())]


if __name__ == "__main__":
    app()
