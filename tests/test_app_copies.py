"""Tests for scripts/quality/app_copies.py (shared UI adoption and local copy counter)."""

import json
import subprocess
import sys
from pathlib import Path
from typing import Final, cast

import pytest
from app_copies import (
    COMPONENT_FAMILIES,
    CONTENT_ROLES,
    DEFAULT_CATALOG,
    ROLE_ALIASES,
    MatchKind,
    anonymize_name,
    build_catalog_index,
    discover_apps,
    extract_ui_imports,
    load_catalog,
    match_local_component,
    parse_kit_version,
    render_json,
    render_markdown,
    render_text,
    scan_app,
    scan_roots,
    tokenize_name,
)

_ROOT: Final[Path] = Path(__file__).resolve().parent.parent
_SCRIPT: Final[Path] = _ROOT / "scripts" / "quality" / "app_copies.py"


@pytest.mark.parametrize(
    ("spec", "expected"),
    [
        ("github:evocaslab/ui#v0.85.2", "v0.85.2"),
        ("git+https://github.com/evocaslab/ui.git#v0.84.0", "v0.84.0"),
        ("^0.85.2", "v0.85.2"),
        ("0.85.2", "v0.85.2"),
        ("workspace:*", "workspace:*"),
    ],
)
def test_parse_kit_version(spec: str, expected: str) -> None:
    assert parse_kit_version(spec) == expected


@pytest.mark.parametrize(
    ("name", "expected"),
    [
        ("UiConfirmDialog", ("ui", "confirm", "dialog")),
        ("AppPageHeader", ("app", "page", "header")),
        ("TOTPSetup", ("totp", "setup")),
        ("2FABanner", ("2", "fa", "banner")),
        ("language-switch", ("language", "switch")),
        ("relative_time", ("relative", "time")),
    ],
)
def test_tokenize_name(name: str, expected: tuple[str, ...]) -> None:
    assert tokenize_name(name) == expected


def test_extract_ui_imports_handles_runtime_multiline_subpaths_and_skips_types() -> None:
    source = """
<script setup lang="ts">
import type { ConfirmRequest } from "@evocaslab/ui";
import {
  UiConfirmDialog,
  UiTextField as TextField,
  type NavGroup,
  // UiBanner
} from "@evocaslab/ui";
import { UiPageHeader } from "@evocaslab/ui/pages";
import { UiActivityLog } from "@evocaslab/ui/activity";
import ChartView from "@evocaslab/ui/chart";
import "@evocaslab/ui/vuetify.css";
import { ref } from "vue";
export { UiCopyButton } from "@evocaslab/ui";
</script>
"""
    assert extract_ui_imports(source) == {
        "UiActivityLog",
        "UiChart",
        "UiConfirmDialog",
        "UiCopyButton",
        "UiPageHeader",
        "UiTextField",
    }


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("/*\nimport { UiNav } from '@evocaslab/ui'\n*/\n", set[str]()),
        ("import { UiNav }\n  from '@evocaslab/ui'\n", {"UiNav"}),
        ("const a = 'src/**/*.ts'\nimport { UiNav } from '@evocaslab/ui'\nconst b = 'x/**/*.ts'\n", {"UiNav"}),
    ],
)
def test_extract_ui_imports_reads_only_real_imports(source: str, expected: set[str]) -> None:
    assert extract_ui_imports(source) == expected


def test_all_rules_reference_real_catalog_components() -> None:
    catalog = load_catalog(DEFAULT_CATALOG)
    assert len(catalog) > 50
    for family in COMPONENT_FAMILIES:
        assert family <= catalog, f"unknown component in family: {family - catalog}"
    for alias, targets in ROLE_ALIASES.items():
        assert set(targets) <= catalog, f"alias {alias!r} targets unknown component: {set(targets) - catalog}"
    for role in CONTENT_ROLES:
        assert set(role.shared) <= catalog, f"role {role.reason!r} targets unknown component"


@pytest.mark.parametrize(
    ("rel_path", "expected_shared", "expected_kind"),
    [
        ("src/components/ConfirmDialog.vue", ("UiConfirmDialog",), MatchKind.NAME),
        ("src/components/AppPageHeader.vue", ("UiPageHeader",), MatchKind.NAME),
        ("src/components/BaseRelativeTime.vue", ("UiRelativeTime",), MatchKind.NAME),
        ("src/components/language-switch.vue", ("UiLanguageSwitch",), MatchKind.NAME),
        ("src/components/AccountMenu.vue", ("UiUserMenu",), MatchKind.ALIAS),
        ("src/components/BrandMark.vue", ("UiBrand",), MatchKind.ALIAS),
        ("src/components/StatusPill.vue", ("UiSummaryChips", "UiChipFilter"), MatchKind.ALIAS),
        ("src/components/DeleteConfirmDialog.vue", ("UiConfirmDialog", "UiNativeConfirmDialog"), MatchKind.ALIAS),
        ("src/components/2FABanner.vue", ("UiSecondFactorBanner",), MatchKind.ALIAS),
        ("src/components/OrderConfirmDialog.vue", ("UiConfirmDialog", "UiNativeConfirmDialog"), MatchKind.ALIAS),
        ("src/pages/NotFoundPage.vue", ("UiErrorPage",), MatchKind.ALIAS),
    ],
)
def test_match_local_component_by_name_and_alias(
    rel_path: str,
    expected_shared: tuple[str, ...],
    expected_kind: MatchKind,
) -> None:
    catalog = load_catalog(DEFAULT_CATALOG)
    index = build_catalog_index(catalog)
    found = match_local_component(rel_path, "<template><div /></template>\n", catalog, index)
    assert found is not None
    assert found.shared == expected_shared
    assert found.kind == expected_kind


def test_thin_wrapper_importing_shared_component_is_not_flagged() -> None:
    catalog = load_catalog(DEFAULT_CATALOG)
    index = build_catalog_index(catalog)
    wrapper = """
<script setup lang="ts">
import { UiConfirmDialog } from "@evocaslab/ui";
</script>
<template><UiConfirmDialog /></template>
"""
    assert match_local_component("src/components/ConfirmDialog.vue", wrapper, catalog, index) is None
    assert match_local_component("src/components/DeleteConfirmDialog.vue", wrapper, catalog, index) is None


@pytest.mark.parametrize(
    ("rel_path", "source", "expected_shared"),
    [
        (
            "src/components/SecretInput.vue",
            "<template><input :type=\"showPassword ? 'text' : 'password'\" /></template>\n",
            ("UiPasswordField",),
        ),
        (
            "src/components/ClipAction.vue",
            (
                "<script setup>const copy = () => navigator.clipboard.writeText('x');</script>"
                "<template><button @click='copy'>Copy</button></template>\n"
            ),
            ("UiCopyButton",),
        ),
        (
            "src/components/ConnectionStrip.vue",
            "<script setup>window.addEventListener('offline', () => {});</script><template><p>Off</p></template>\n",
            ("UiOfflineBanner",),
        ),
        (
            "src/components/AgeStamp.vue",
            "<script setup>const fmt = new Intl.RelativeTimeFormat('en');</script><template><span /></template>\n",
            ("UiRelativeTime",),
        ),
        (
            "src/components/PromptSheet.vue",
            "<script setup>el.showModal();</script><template><dialog><slot /></dialog></template>\n",
            ("UiNativeConfirmDialog", "UiFormDialog"),
        ),
        (
            "src/components/SectionSwitcher.vue",
            '<template><div role="tablist"><button role="tab">A</button></div><div role="tabpanel" /></template>\n',
            ("UiTabs",),
        ),
        (
            "src/components/RowMenu.vue",
            '<template><div @contextmenu.prevent="open"><ul role="menu" /></div></template>\n',
            ("UiContextActions", "UiContextMenu"),
        ),
        (
            "src/components/FoldBox.vue",
            '<template><button type="button" :aria-expanded="open" :aria-controls="id">More</button></template>\n',
            ("UiCollapsible",),
        ),
    ],
)
def test_match_local_component_by_content_role(
    rel_path: str,
    source: str,
    expected_shared: tuple[str, ...],
) -> None:
    catalog = load_catalog(DEFAULT_CATALOG)
    index = build_catalog_index(catalog)
    found = match_local_component(rel_path, source, catalog, index)
    assert found is not None
    assert found.shared == expected_shared
    assert found.kind == MatchKind.ROLE


def test_page_files_do_not_trigger_content_role_false_positives() -> None:
    catalog = load_catalog(DEFAULT_CATALOG)
    index = build_catalog_index(catalog)
    source = '<template><button type="button" :aria-expanded="open" :aria-controls="id">Details</button></template>\n'
    assert match_local_component("src/pages/OrdersPage.vue", source, catalog, index) is None
    assert match_local_component("src/views/SettingsView.vue", source, catalog, index) is None
    domain_card = "<template><article /></template>\n"
    assert match_local_component("src/components/OrderCard.vue", domain_card, catalog, index) is None


def _load_apps(text: str) -> list[dict[str, object]]:
    raw: object = json.loads(text)  # pyright: ignore[reportAny]  # reason: json.loads returns Any in typeshed
    assert isinstance(raw, dict)
    raw_dict = cast("dict[object, object]", raw)  # reason: narrow Unknown dict from isinstance
    apps = raw_dict["apps"]
    assert isinstance(apps, list)
    apps_list = cast("list[object]", apps)  # reason: narrow Unknown list from isinstance
    out: list[dict[str, object]] = []
    for item in apps_list:
        assert isinstance(item, dict)
        item_dict = cast("dict[object, object]", item)  # reason: narrow Unknown item dict
        out.append({key: value for key, value in item_dict.items() if isinstance(key, str)})
    return out


def _write_file(path: Path, content: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    _ = path.write_text(content, encoding="utf-8")


def _build_workspace(root: Path) -> None:
    # The library repo itself must be skipped.
    _write_file(root / "ui" / "package.json", json.dumps({"name": "@evocaslab/ui", "version": "0.85.2"}))

    # Consumer app 1: root package.json.
    _write_file(
        root / "example-alpha" / "package.json",
        json.dumps(
            {
                "name": "example/alpha",
                "dependencies": {"@evocaslab/ui": "github:evocaslab/ui#v0.85.2"},
            },
        ),
    )
    _write_file(
        root / "example-alpha" / "src" / "App.vue",
        '<script setup lang="ts">\nimport { UiAppShell, UiTextField } from "@evocaslab/ui";\n</script>\n',
    )
    _write_file(
        root / "example-alpha" / "src" / "components" / "ConfirmDialog.vue",
        "<template><v-dialog /></template>\n",
    )
    _write_file(
        root / "example-alpha" / "src" / "components" / "WrappedHeader.vue",
        '<script setup lang="ts">\nimport { UiPageHeader } from "@evocaslab/ui";\n</script>\n',
    )
    _write_file(
        root / "example-alpha" / "tests" / "AboutDialog.vue",
        "<template><div /></template>\n",
    )

    # Consumer app 2: nested web/package.json with generic name "web".
    _write_file(
        root / "example-beta" / "web" / "package.json",
        json.dumps(
            {
                "name": "web",
                "dependencies": {"@evocaslab/ui": "github:evocaslab/ui#v0.84.0"},
            },
        ),
    )
    _write_file(
        root / "example-beta" / "web" / "src" / "components" / "AccountMenu.vue",
        "<template><div /></template>\n",
    )
    _write_file(
        root / "example-beta" / "web" / "src" / "components" / "ConfirmDialog.vue",
        "<template><div /></template>\n",
    )


def test_discover_and_scan_workspace_with_anonymization(tmp_path: Path) -> None:
    _build_workspace(tmp_path)
    discovered = discover_apps([tmp_path])
    assert [(name, version) for _, name, version in discovered] == [
        ("example-beta/web", "v0.84.0"),
        ("example/alpha", "v0.85.2"),
    ]

    catalog = load_catalog(DEFAULT_CATALOG)
    app_dir, name, version = discovered[1]
    report = scan_app(app_dir, name, version, catalog)
    assert report.shared_used == ("UiAppShell", "UiPageHeader", "UiTextField")
    assert [copy.path for copy in report.copies] == ["src/components/ConfirmDialog.vue"]

    generic_reports = scan_roots([tmp_path], generic=True)
    assert [item.name for item in generic_reports] == ["app-1", "app-2"]

    masked_name = anonymize_name("example/beta", tmp_path / "example-beta", 1, generic=False, private_names=["beta"])
    assert masked_name == "client-app-1"

    text_out = render_text(generic_reports)
    assert "app-1 (v0.84.0)" in text_out
    assert "UiConfirmDialog: 2 in 2 app(s)" in text_out

    md_out = render_markdown(generic_reports)
    assert "| App | Kit version | Shared parts used | Local copies |" in md_out
    assert "| `UiConfirmDialog` | 2 | 2 |" in md_out

    parsed_apps = _load_apps(render_json(generic_reports))
    assert len(parsed_apps) == 2
    assert parsed_apps[0]["kitVersion"] == "v0.84.0"


def test_static_asset_default_import_is_not_a_shared_part() -> None:
    assert extract_ui_imports('import script from "@evocaslab/ui/static/ui.js?raw";\n') == set()


def test_template_skeletons_and_second_clones_are_not_counted(tmp_path: Path) -> None:
    def manifest(name: str, version: str) -> str:
        return json.dumps({"name": name, "dependencies": {"@evocaslab/ui": f"github:evocaslab/ui#{version}"}})

    _write_file(tmp_path / "skeleton" / "package.json", manifest("__NAME__-web", "v0.85.2"))
    for clone, version in (("old-name", "v0.9.0"), ("new-name", "v0.85.2")):
        _write_file(tmp_path / clone / ".git" / "config", '[remote "origin"]\n\turl = https://example.com/o/r.git\n')
        _write_file(tmp_path / clone / "web" / "package.json", manifest("r-web", version))

    assert [(path.parent.name, version) for path, _, version in discover_apps([tmp_path])] == [("new-name", "v0.85.2")]


@pytest.mark.parametrize(
    ("app_source", "art", "counted"),
    [
        ('import { UiBrand } from "@evocaslab/ui";\n', "<template><svg /></template>\n", 0),
        ('import { UiBrand } from "@evocaslab/ui";\n', "<template><b>{{ name }}</b></template>\n", 1),
        ("", "<template><svg /></template>\n", 1),
    ],
)
def test_logo_art_of_the_shared_lockup_is_not_a_copy(tmp_path: Path, app_source: str, art: str, counted: int) -> None:
    _write_file(tmp_path / "src" / "app.ts", app_source)
    _write_file(tmp_path / "src" / "components" / "BrandMark.vue", art)

    report = scan_app(tmp_path, "app", "v0.85.2", load_catalog(DEFAULT_CATALOG))

    assert len(report.copies) == counted


def test_cli_outputs_valid_json_and_rejects_missing_root(tmp_path: Path) -> None:
    _build_workspace(tmp_path)
    _write_file(
        tmp_path / "example-alpha" / "src" / "components" / "SecretNameConfirmDialog.vue",
        "<template><div /></template>\n",
    )
    run = subprocess.run(  # noqa: S603 - the script under test, no shell
        [sys.executable, str(_SCRIPT), "--generic", "--format", "json", str(tmp_path)],
        capture_output=True,
        text=True,
        check=False,
    )
    assert run.returncode == 0, run.stderr
    cli_apps = _load_apps(run.stdout)
    assert [app["name"] for app in cli_apps] == ["app-1", "app-2"]
    assert "example-beta" not in run.stdout
    assert "example/alpha" not in run.stdout
    assert "SecretName" not in run.stdout
    assert "copy-2.vue" in run.stdout

    missing = subprocess.run(  # noqa: S603 - the script under test, no shell
        [sys.executable, str(_SCRIPT), str(tmp_path / "does-not-exist")],
        capture_output=True,
        text=True,
        check=False,
    )
    assert missing.returncode == 2
    assert "path does not exist" in missing.stderr
