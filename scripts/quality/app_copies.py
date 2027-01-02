# /// script
# requires-python = ">=3.14"
# dependencies = ["typer>=0.15"]
# ///
"""Count @evocaslab/ui version, shared parts used, and local copies across consumer apps.

Usage:
    uv run --script scripts/quality/app_copies.py [ROOT ...]
    just q-app-copies --generic --format markdown [ROOT ...]

For each Vue app that depends on `@evocaslab/ui`, reports:
- the pinned kit version from `package.json`,
- the shared runtime symbols imported from `@evocaslab/ui` (and its sub-entries),
- local `.vue` components whose name, role alias, or template/script role matches a shared component
  without importing that shared component.

No model or network access is used. Pass `--generic` to replace every app name with `app-1`, `app-2`, ...
and every local file name with `copy-1.vue`, ... for output written into this public repository.
"""

import json
import os
import re
from collections.abc import Iterable, Sequence
from dataclasses import dataclass, replace
from datetime import UTC, date, datetime
from enum import StrEnum
from pathlib import Path
from typing import Annotated, Final, cast

import typer

_REPO_ROOT: Final[Path] = Path(__file__).resolve().parents[2]
DEFAULT_CATALOG: Final[Path] = _REPO_ROOT / "docs" / "components.json"

_PACKAGE_NAME: Final[str] = "@evocaslab/ui"
_SKIP_DIRS: Final[frozenset[str]] = frozenset(
    {
        ".claude",
        ".git",
        ".nuxt",
        ".output",
        ".quality",
        ".venv",
        ".vite",
        ".worktrees",
        "__pycache__",
        "build",
        "coverage",
        "dist",
        "dist-demo",
        "node_modules",
        "playwright-report",
        "target",
        "test-results",
        "vendor",
        "venv",
        "worktrees",
    },
)
_TEST_DIRS: Final[frozenset[str]] = frozenset(
    {"__mocks__", "__tests__", "demo", "e2e", "fixtures", "generated", "stories", "test", "tests"},
)
_PAGE_DIRS: Final[frozenset[str]] = frozenset({"pages", "routes", "screens", "views"})
_SOURCE_EXTS: Final[frozenset[str]] = frozenset({".js", ".mjs", ".mts", ".ts", ".vue"})
_TEST_FILE_SUFFIXES: Final[tuple[str, ...]] = (
    ".d.ts",
    ".spec.js",
    ".spec.ts",
    ".stories.ts",
    ".stories.vue",
    ".test.js",
    ".test.ts",
)
_GENERIC_PKG_NAMES: Final[frozenset[str]] = frozenset(
    {"app", "client", "desktop", "frontend", "site", "ui", "web", "webapp"},
)
_WRAPPER_PREFIXES: Final[frozenset[str]] = frozenset(
    {"app", "base", "common", "custom", "local", "my", "shared", "the", "ui"},
)
_TOKEN_SYNONYMS: Final[dict[str, str]] = {
    "btn": "button",
    "colour": "color",
    "detail": "details",
    "dlg": "dialog",
    "enroll": "enrol",
    "lang": "language",
    "locale": "language",
    "modal": "dialog",
    "navigation": "nav",
    "pwd": "password",
    "selector": "switch",
    "snackbar": "toast",
    "switcher": "switch",
}
_MIN_SUFFIX_TOKENS: Final[int] = 2
_MAX_CONTENT_ROLE_LINES: Final[int] = 180

_TOKEN_RE: Final[re.Pattern[str]] = re.compile(r"[A-Z]+(?=[A-Z][a-z]|\d|\b)|[A-Z]?[a-z]+|\d+")
_TAG_VERSION_RE: Final[re.Pattern[str]] = re.compile(r"#(v\d+\.\d+\.\d+(?:[-+][\w.-]+)?)\b")
_SEMVER_RE: Final[re.Pattern[str]] = re.compile(r"^[~^=]?v?(\d+\.\d+\.\d+(?:[-+][\w.-]+)?)$")
_IMPORT_RE: Final[re.Pattern[str]] = re.compile(
    r"(?m)^[ \t]*(?:import|export)\s+(type\b\s+)?"
    r"(\{[^}]*\}|[A-Za-z_$][\w$]*(?:\s*,\s*\{[^}]*\})?)\s*from\s*"
    r"""["']@evocaslab/ui(?:/([^"']+))?["']""",
)
_BLOCK_COMMENT_RE: Final[re.Pattern[str]] = re.compile(r"/\*[\s\S]*?\*/")
# Only a comment that starts its line: a glob string such as "src/**/*.ts" must not open one.
_LEADING_BLOCK_COMMENT_RE: Final[re.Pattern[str]] = re.compile(r"(?m)^[ \t]*/\*[\s\S]*?\*/")
_LINE_COMMENT_RE: Final[re.Pattern[str]] = re.compile(r"//[^\n]*")
_TYPE_MODIFIER_RE: Final[re.Pattern[str]] = re.compile(r"^type\s+")
_AS_ALIAS_RE: Final[re.Pattern[str]] = re.compile(r"\s+as\s+")
_SEPARATORS_RE: Final[re.Pattern[str]] = re.compile(r"[ _-]+")
_ORIGIN_RE: Final[re.Pattern[str]] = re.compile(r'\[remote "origin"\][^\[]*?\burl\s*=\s*(\S+)')
_DIGITS_RE: Final[re.Pattern[str]] = re.compile(r"\d+")

# Equivalent component families: importing any member satisfies a match against another member of the family.
COMPONENT_FAMILIES: Final[tuple[frozenset[str], ...]] = (
    frozenset({"UiConfirmDialog", "UiConfirmHost", "UiNativeConfirmDialog"}),
    frozenset({"UiAboutDialog", "UiAboutPanel"}),
    frozenset({"UiFormDialog", "MovableDialog"}),
    frozenset({"UiNav", "UiNavDrawer"}),
    frozenset({"UiListPager", "UiListPaging"}),
    frozenset({"UiShortcutsHelp", "UiHotkeyHelp"}),
    frozenset({"UiContextActions", "UiContextMenu"}),
    frozenset({"UiCollapsible", "UiAccordion", "UiCollapsibleGroup"}),
    frozenset({"UiSummaryChips", "UiChipFilter"}),
    frozenset({"UiTooltip", "UiHelpHint"}),
    frozenset({"UiAuditLog", "UiActivityLog"}),
    frozenset({"UiStepUpDialog", "UiStepUpHost"}),
    frozenset({"UiToastHost", "UiToastHistory"}),
)

# Role aliases where local component names differ from the exact `Ui*` component name.
ROLE_ALIASES: Final[dict[str, tuple[str, ...]]] = {
    "2-fa-banner": ("UiSecondFactorBanner",),
    "2-fa-enrol-banner": ("UiSecondFactorBanner",),
    "about-dialog": ("UiAboutDialog", "UiAboutPanel"),
    "account-menu": ("UiUserMenu",),
    "account-security": ("UiSecurityPanel",),
    "activity-log": ("UiActivityLog",),
    "address-search": ("UiAddressSearch",),
    "api-version-notice": ("UiServerOlderNotice",),
    "app-layout": ("UiAppShell",),
    "app-logo": ("UiBrand",),
    "async-section": ("UiLoadSection",),
    "audit-log": ("UiAuditLog",),
    "authenticator-setup": ("UiTotpSetup",),
    "auto-refresh-button": ("UiRefreshButton",),
    "autocomplete-field": ("UiComboboxField",),
    "backup-codes": ("UiRecoveryCodes",),
    "bottom-bar": ("UiTabBar",),
    "bottom-nav": ("UiTabBar",),
    "brand-logo": ("UiBrand",),
    "brand-mark": ("UiBrand",),
    "bug-report-dialog": ("UiProblemReport",),
    "bulk-action-bar": ("UiSelectionBar",),
    "bulk-bar": ("UiSelectionBar",),
    "change-password-card": ("UiChangePasswordForm",),
    "changelog-dialog": ("UiWhatsNew",),
    "cmd-k": ("UiCommandPalette",),
    "collapsible-section": ("UiCollapsible",),
    "color-mode-switch": ("UiThemeSwitch",),
    "color-picker": ("UiColorField",),
    "command-palette": ("UiCommandPalette",),
    "confirm-dialog": ("UiConfirmDialog", "UiNativeConfirmDialog"),
    "copy-button": ("UiCopyButton",),
    "copy-to-clipboard": ("UiCopyButton",),
    "csv-import-dialog": ("UiImportDialog",),
    "dark-mode-toggle": ("UiThemeSwitch",),
    "data-table": ("UiDataTable",),
    "date-input": ("UiDateField",),
    "date-picker": ("UiDateField",),
    "date-time-input": ("UiDateTimeField",),
    "date-time-picker": ("UiDateTimeField",),
    "datetime-field": ("UiDateTimeField",),
    "datetime-input": ("UiDateTimeField",),
    "datetime-picker": ("UiDateTimeField",),
    "delete-confirm-dialog": ("UiConfirmDialog", "UiNativeConfirmDialog"),
    "details-dialog": ("UiDetailsDialog",),
    "disclosure-section": ("UiCollapsible",),
    "drop-zone": ("UiFileInput",),
    "enrol-2-fa-banner": ("UiSecondFactorBanner",),
    "error-page": ("UiErrorPage",),
    "error-toast": ("UiErrorSnack",),
    "expandable-section": ("UiCollapsible",),
    "file-dropzone": ("UiFileInput",),
    "file-upload": ("UiFileInput",),
    "filter-chips": ("UiSummaryChips", "UiChipFilter"),
    "forbidden-page": ("UiErrorPage",),
    "help-tooltip": ("UiHelpHint", "UiTooltip"),
    "info-dialog": ("UiDetailsDialog",),
    "info-tooltip": ("UiHelpHint", "UiTooltip"),
    "keyboard-shortcuts": ("UiShortcutsHelp", "UiHotkeyHelp"),
    "kpi-card": ("UiStatCard",),
    "language-picker": ("UiLanguageSwitch",),
    "language-switch": ("UiLanguageSwitch",),
    "loading-overlay": ("UiBusyOverlay",),
    "loading-section": ("UiLoadSection",),
    "location-picker": ("UiPointPicker",),
    "location-search": ("UiAddressSearch",),
    "main-layout": ("UiAppShell",),
    "map-picker": ("UiPointPicker",),
    "metric-card": ("UiStatCard",),
    "mfa-banner": ("UiSecondFactorBanner",),
    "multi-select": ("UiMultiSelectField",),
    "nav-item": ("UiNav",),
    "nav-menu": ("UiNav",),
    "new-version-banner": ("UiUpdatePrompt",),
    "not-found-page": ("UiErrorPage",),
    "notification-host": ("UiToastHost",),
    "number-input": ("UiNumberField",),
    "numeric-field": ("UiNumberField",),
    "offline-indicator": ("UiOfflineBanner",),
    "offline-notice": ("UiOfflineBanner",),
    "onboarding-guide": ("UiScreenGuide",),
    "out-link": ("UiExternalLink",),
    "page-guide": ("UiScreenGuide",),
    "page-header": ("UiPageHeader",),
    "pager-bar": ("UiListPager", "UiListPaging"),
    "pagination-bar": ("UiListPager", "UiListPaging"),
    "password-input": ("UiPasswordField",),
    "password-strength-field": ("UiNewPasswordField",),
    "place-search": ("UiAddressSearch",),
    "profile-menu": ("UiUserMenu",),
    "qr-totp": ("UiTotpSetup",),
    "quantity-input": ("UiQuantityField",),
    "quick-search-dialog": ("UiCommandPalette",),
    "reauth-dialog": ("UiStepUpDialog",),
    "recovery-codes": ("UiRecoveryCodes",),
    "refresh-button": ("UiRefreshButton",),
    "relative-time": ("UiRelativeTime",),
    "release-notes-dialog": ("UiWhatsNew",),
    "reload-button": ("UiRefreshButton",),
    "report-problem-dialog": ("UiProblemReport",),
    "screen-header": ("UiPageHeader",),
    "second-factor-enrol-banner": ("UiSecondFactorBanner",),
    "security-settings": ("UiSecurityPanel",),
    "select-input": ("UiSelectField",),
    "side-nav": ("UiNav", "UiNavDrawer"),
    "sidebar-nav": ("UiNav", "UiNavDrawer"),
    "stale-banner": ("UiStaleTabNotice",),
    "stale-notice": ("UiStaleTabNotice",),
    "status-chip": ("UiSummaryChips", "UiChipFilter"),
    "status-pill": ("UiSummaryChips", "UiChipFilter"),
    "step-up-dialog": ("UiStepUpDialog",),
    "sudo-dialog": ("UiStepUpDialog",),
    "theme-picker": ("UiThemeSwitch",),
    "theme-toggle": ("UiThemeSwitch",),
    "time-ago": ("UiRelativeTime",),
    "time-input": ("UiTimeField",),
    "time-picker": ("UiTimeField",),
    "toast-container": ("UiToastHost",),
    "totp-setup": ("UiTotpSetup",),
    "two-factor-banner": ("UiSecondFactorBanner",),
    "typed-confirm-dialog": ("UiConfirmDialog", "UiNativeConfirmDialog"),
    "unsaved-changes-dialog": ("DiscardDialog",),
    "update-banner": ("UiUpdatePrompt",),
    "user-avatar": ("UiAvatar",),
    "user-menu": ("UiUserMenu",),
    "version-dialog": ("UiAboutDialog",),
    "version-mismatch-notice": ("UiServerOlderNotice",),
    "view-header": ("UiPageHeader",),
}

# Suffixes specific enough to identify a local copy even with a domain prefix (e.g. `OrderConfirmDialog.vue`).
_SAFE_SUFFIX_ALIASES: Final[frozenset[str]] = frozenset(
    {
        "about-dialog",
        "account-menu",
        "brand-mark",
        "command-palette",
        "confirm-dialog",
        "copy-button",
        "date-field",
        "date-time-field",
        "datetime-field",
        "details-dialog",
        "import-dialog",
        "language-switch",
        "offline-banner",
        "page-header",
        "password-field",
        "recovery-codes",
        "refresh-button",
        "relative-time",
        "second-factor-banner",
        "security-panel",
        "server-older-notice",
        "stale-tab-notice",
        "status-chip",
        "status-pill",
        "step-up-dialog",
        "theme-switch",
        "time-field",
        "totp-setup",
        "update-prompt",
        "user-menu",
    },
)


class OutputFormat(StrEnum):
    """Supported report formats."""

    TEXT = "text"
    MARKDOWN = "markdown"
    JSON = "json"
    # The number of apps per part, without any name: docs/app-use.json.
    USE = "use"


class MatchKind(StrEnum):
    """How a local component matched a shared component."""

    NAME = "name"
    ALIAS = "alias"
    ROLE = "role"


@dataclass(frozen=True)
class ContentRole:
    """High-precision template/script signature for a shared UI component role."""

    shared: tuple[str, ...]
    reason: str
    required: tuple[re.Pattern[str], ...]
    excluded: tuple[re.Pattern[str], ...] = ()


CONTENT_ROLES: Final[tuple[ContentRole, ...]] = (
    ContentRole(
        shared=("UiPasswordField",),
        reason="password input with reveal toggle",
        required=(
            re.compile(r"""type\s*=\s*["']password["']|:\s*type\s*=[^>\n]*['"]password['"]"""),
            re.compile(
                r"""\b(?:showPassword|reveal|hidePassword|showSecret)\b|aria-label[^>\n]*password""", re.IGNORECASE
            ),
        ),
    ),
    ContentRole(
        shared=("UiCopyButton",),
        reason="clipboard copy control",
        required=(
            re.compile(r"\bnavigator\.clipboard\.writeText\s*\("),
            re.compile(r"<button\b"),
        ),
    ),
    ContentRole(
        shared=("UiOfflineBanner",),
        reason="online/offline listener",
        required=(re.compile(r"""\bnavigator\.onLine\b|addEventListener\(\s*["']offline["']"""),),
    ),
    ContentRole(
        shared=("UiRelativeTime",),
        reason="RelativeTimeFormat display",
        required=(re.compile(r"\bIntl\.RelativeTimeFormat\b"),),
    ),
    ContentRole(
        shared=("UiNativeConfirmDialog", "UiFormDialog"),
        reason="native dialog shell",
        required=(
            re.compile(r"<dialog\b"),
            re.compile(r"\.showModal\s*\("),
        ),
    ),
    ContentRole(
        shared=("UiTabs",),
        reason="WAI-ARIA tablist",
        required=(
            re.compile(r"""role\s*=\s*["']tablist["']"""),
            re.compile(r"""role\s*=\s*["']tab["']"""),
            re.compile(r"""role\s*=\s*["']tabpanel["']"""),
        ),
    ),
    ContentRole(
        shared=("UiContextActions", "UiContextMenu"),
        reason="custom context menu",
        required=(
            re.compile(r"@contextmenu\b"),
            re.compile(r"""role\s*=\s*["']menu["']"""),
        ),
    ),
    ContentRole(
        shared=("UiCollapsible",),
        reason="disclosure button with aria-expanded and aria-controls",
        required=(
            re.compile(r"<button\b"),
            re.compile(r":?aria-expanded\b"),
            re.compile(r":?aria-controls\b"),
        ),
        excluded=(re.compile(r"""role\s*=\s*["'](?:menu|combobox|listbox|tablist)["']|<nav\b"""),),
    ),
)


@dataclass(frozen=True)
class LocalCopy:
    """One local Vue component that appears to duplicate a shared kit component."""

    path: str
    component: str
    shared: tuple[str, ...]
    kind: MatchKind
    reason: str


@dataclass(frozen=True)
class AppReport:
    """Summary of one consumer app's `@evocaslab/ui` adoption and local copies."""

    name: str
    kit_version: str
    shared_used: tuple[str, ...]
    copies: tuple[LocalCopy, ...]


def _parse_json(text: str) -> object:
    # json.loads is typed as Any in typeshed; every field is narrowed with isinstance below.
    return json.loads(text)  # pyright: ignore[reportAny]  # reason: json.loads returns Any in typeshed


def _as_dict(value: object) -> dict[str, object] | None:
    if not isinstance(value, dict):
        return None
    # isinstance(..., dict) narrows to dict[Unknown, Unknown] in basedpyright.
    pairs = cast("dict[object, object]", value)  # reason: narrow Unknown dict safely before key check
    return {key: item for key, item in pairs.items() if isinstance(key, str)}


def _as_list(value: object) -> list[object] | None:
    if not isinstance(value, list):
        return None
    # isinstance(..., list) narrows to list[Unknown] in basedpyright.
    return cast("list[object]", value)  # reason: narrow Unknown list safely


def load_catalog(path: Path = DEFAULT_CATALOG) -> frozenset[str]:
    """Return the exported component names listed in `docs/components.json`."""
    data = _as_dict(_parse_json(path.read_text(encoding="utf-8")))
    if data is None:
        return frozenset()
    components = _as_list(data.get("components"))
    if components is None:
        return frozenset()
    names: set[str] = set()
    for entry in components:
        record = _as_dict(entry)
        name = record.get("name") if record is not None else None
        if isinstance(name, str):
            names.add(name)
    return frozenset(names)


def parse_kit_version(spec: str) -> str:
    """Normalize a `package.json` dependency spec for `@evocaslab/ui` to its version tag."""
    cleaned = spec.strip()
    tag = _TAG_VERSION_RE.search(cleaned)
    if tag is not None:
        return tag.group(1)
    semver = _SEMVER_RE.match(cleaned)
    if semver is not None:
        return f"v{semver.group(1)}"
    return cleaned


def tokenize_name(name: str) -> tuple[str, ...]:
    """Split a PascalCase, camelCase, kebab-case, or snake_case name into lowercase tokens."""
    return tuple(match.group(0).lower() for match in _TOKEN_RE.finditer(name))


def _strip_wrapper_prefixes(tokens: tuple[str, ...]) -> tuple[str, ...]:
    index = 0
    while index < len(tokens) - 1 and tokens[index] in _WRAPPER_PREFIXES:
        index += 1
    return tokens[index:]


def _canonicalize(tokens: tuple[str, ...]) -> tuple[str, ...]:
    return tuple(_TOKEN_SYNONYMS.get(token, token) for token in tokens)


def build_catalog_index(catalog: frozenset[str]) -> dict[tuple[str, ...], str]:
    """Map normalized base token tuples to shared component names."""
    index: dict[tuple[str, ...], str] = {}
    for component in sorted(catalog):
        tokens = tokenize_name(component)
        base = tokens[1:] if len(tokens) > 1 and tokens[0] == "ui" else tokens
        index[base] = component
        canonical = _canonicalize(base)
        if canonical not in index:
            index[canonical] = component
    return index


def _family_of(components: Iterable[str]) -> frozenset[str]:
    members = set(components)
    for family in COMPONENT_FAMILIES:
        if members & family:
            members.update(family)
    return frozenset(members)


def _parse_named_imports(inside: str) -> Iterable[str]:
    for raw_item in inside.split(","):
        item = raw_item.strip()
        if not item or _TYPE_MODIFIER_RE.match(item):
            continue
        symbol = _AS_ALIAS_RE.split(item, maxsplit=1)[0].strip()
        if symbol:
            yield symbol


def extract_ui_imports(source: str) -> set[str]:
    """Extract runtime symbol names imported or re-exported from `@evocaslab/ui`."""
    found: set[str] = set()
    for match in _IMPORT_RE.finditer(_LEADING_BLOCK_COMMENT_RE.sub("", source)):
        type_only, clause, subpath = match.group(1), match.group(2), match.group(3)
        if type_only is not None:
            continue
        cleaned = _LINE_COMMENT_RE.sub("", _BLOCK_COMMENT_RE.sub("", clause)).strip()
        brace_start = cleaned.find("{")
        default_part = cleaned[:brace_start].strip().rstrip(",").strip() if brace_start >= 0 else cleaned
        # A default import of a static asset (`static/ui.js?raw`) names the file, not a part of the kit.
        if default_part and not (subpath or "").startswith("static/"):
            found.add("UiChart" if subpath == "chart" else default_part)
        if brace_start >= 0:
            brace_end = cleaned.rfind("}")
            inside = cleaned[brace_start + 1 : brace_end if brace_end >= 0 else len(cleaned)]
            found.update(_parse_named_imports(inside))
    return found


def _match_by_name(
    raw_tokens: tuple[str, ...],
    catalog_index: dict[tuple[str, ...], str],
) -> tuple[str, ...] | None:
    stripped = _strip_wrapper_prefixes(raw_tokens)
    for candidate in (raw_tokens, stripped, _canonicalize(stripped)):
        if candidate in catalog_index:
            return (catalog_index[candidate],)
    return None


def _match_by_suffix_alias(
    tokens: tuple[str, ...],
    catalog: frozenset[str],
    catalog_index: dict[tuple[str, ...], str],
) -> tuple[tuple[str, ...], str] | None:
    for size in range(len(tokens) - 1, _MIN_SUFFIX_TOKENS - 1, -1):
        suffix_tokens = tokens[-size:]
        suffix_key = "-".join(suffix_tokens)
        if suffix_key not in _SAFE_SUFFIX_ALIASES:
            continue
        targets = tuple(name for name in ROLE_ALIASES.get(suffix_key, ()) if name in catalog)
        if not targets and suffix_tokens in catalog_index:
            targets = (catalog_index[suffix_tokens],)
        if targets:
            return targets, suffix_key
    return None


def _match_by_alias(
    raw_tokens: tuple[str, ...],
    catalog: frozenset[str],
    catalog_index: dict[tuple[str, ...], str],
) -> tuple[tuple[str, ...], str] | None:
    stripped = _strip_wrapper_prefixes(raw_tokens)
    variants = (stripped, _canonicalize(stripped))
    for tokens in variants:
        key = "-".join(tokens)
        if key in ROLE_ALIASES:
            targets = tuple(name for name in ROLE_ALIASES[key] if name in catalog)
            if targets:
                return targets, key
    for tokens in variants:
        suffix_match = _match_by_suffix_alias(tokens, catalog, catalog_index)
        if suffix_match is not None:
            return suffix_match
    return None


def _is_page_file(rel_path: str, stem: str) -> bool:
    parts = {part.lower() for part in Path(rel_path).parts[:-1]}
    return bool(parts & _PAGE_DIRS) or stem.endswith(("Page", "View"))


def _match_by_role(source: str, catalog: frozenset[str]) -> tuple[tuple[str, ...], str] | None:
    if len(source.splitlines()) > _MAX_CONTENT_ROLE_LINES:
        return None
    for rule in CONTENT_ROLES:
        if any(pattern.search(source) for pattern in rule.excluded):
            continue
        if all(pattern.search(source) for pattern in rule.required):
            targets = tuple(name for name in rule.shared if name in catalog)
            if targets:
                return targets, rule.reason
    return None


def _find_match(
    rel_path: str,
    stem: str,
    source: str,
    catalog: frozenset[str],
    catalog_index: dict[tuple[str, ...], str],
) -> tuple[tuple[str, ...], MatchKind, str] | None:
    raw_tokens = tokenize_name(stem)
    if not raw_tokens:
        return None
    by_name = _match_by_name(raw_tokens, catalog_index)
    if by_name is not None:
        return by_name, MatchKind.NAME, f"name matches {', '.join(by_name)}"
    by_alias = _match_by_alias(raw_tokens, catalog, catalog_index)
    if by_alias is not None:
        targets, alias_key = by_alias
        return targets, MatchKind.ALIAS, f"role alias: {alias_key}"
    if not _is_page_file(rel_path, stem):
        by_role = _match_by_role(source, catalog)
        if by_role is not None:
            targets, reason = by_role
            return targets, MatchKind.ROLE, f"role: {reason}"
    return None


def match_local_component(
    rel_path: str,
    source: str,
    catalog: frozenset[str],
    catalog_index: dict[tuple[str, ...], str],
) -> LocalCopy | None:
    """Return a `LocalCopy` when a `.vue` file matches a shared component without importing it."""
    stem = Path(rel_path).stem
    found = _find_match(rel_path, stem, source, catalog, catalog_index)
    if found is None:
        return None
    targets, kind, reason = found
    if extract_ui_imports(source) & _family_of(targets):
        return None
    return LocalCopy(rel_path, stem, targets, kind, reason)


def _derive_app_name(app_dir: Path, raw_pkg_name: object) -> str:
    if isinstance(raw_pkg_name, str):
        cleaned = raw_pkg_name.strip()
        bare = cleaned.rsplit("/", maxsplit=1)[-1].lower()
        if cleaned and bare not in _GENERIC_PKG_NAMES:
            return cleaned
    parent_name = app_dir.parent.name
    if parent_name and app_dir.name.lower() in _GENERIC_PKG_NAMES:
        return f"{parent_name}/{app_dir.name}"
    return app_dir.name


def _ui_dep_spec(pkg: dict[str, object]) -> str | None:
    for section_name in ("dependencies", "devDependencies"):
        section = _as_dict(pkg.get(section_name))
        if section is not None:
            spec = section.get(_PACKAGE_NAME)
            if isinstance(spec, str) and spec.strip():
                return spec
    return None


def _read_app_entry(dirpath: Path) -> tuple[Path, str, str] | None:
    pkg_path = dirpath / "package.json"
    try:
        pkg = _as_dict(_parse_json(pkg_path.read_text(encoding="utf-8")))
    except (OSError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    if pkg is None or pkg.get("name") == _PACKAGE_NAME:
        return None
    spec = _ui_dep_spec(pkg)
    # A `__NAME__` package is a repository template's skeleton, not an app.
    if spec is None or "__" in str(pkg.get("name", "")):
        return None
    resolved = dirpath.resolve()
    return (resolved, _derive_app_name(resolved, pkg.get("name")), parse_kit_version(spec))


def discover_apps(roots: Sequence[Path]) -> list[tuple[Path, str, str]]:
    """Find consumer apps depending on `@evocaslab/ui` under `roots`."""
    found: dict[Path, tuple[Path, str, str]] = {}
    for root in roots:
        if not root.is_dir():
            continue
        for dirpath, dirnames, filenames in root.walk():
            dirnames[:] = sorted(name for name in dirnames if name not in _SKIP_DIRS)
            if "package.json" not in filenames:
                continue
            entry = _read_app_entry(dirpath)
            if entry is not None and entry[0] not in found:
                found[entry[0]] = entry
    return sorted(_newest_clone_only(found.values()), key=lambda item: (item[1].casefold(), str(item[0])))


def _clone_identity(app_dir: Path) -> str:
    """Name an app by its git origin and place in the repository, so that two clones of it are one app."""
    for top in (app_dir, *app_dir.parents):
        config = top / ".git" / "config"
        if config.is_file():
            origin = _ORIGIN_RE.search(config.read_text(encoding="utf-8", errors="replace"))
            if origin is not None:
                return f"{origin.group(1)}:{app_dir.relative_to(top).as_posix()}"
            break
    return str(app_dir)


def _version_key(version: str) -> tuple[int, ...]:
    return tuple(int(match.group(0)) for match in _DIGITS_RE.finditer(version))


def _newest_clone_only(apps: Iterable[tuple[Path, str, str]]) -> list[tuple[Path, str, str]]:
    """Keep one entry per app: the clone with the highest kit version (a stale clone of a renamed repo loses)."""
    newest: dict[str, tuple[Path, str, str]] = {}
    for entry in apps:
        key = _clone_identity(entry[0])
        if key not in newest or _version_key(entry[2]) > _version_key(newest[key][2]):
            newest[key] = entry
    return list(newest.values())


def _fold(text: str) -> str:
    return _SEPARATORS_RE.sub("", text.casefold())


def load_private_names(explicit: Path | None = None) -> list[str]:
    """Read private consumer names from `explicit`, `$PRIVATE_NAMES_FILE`, or the local cache."""
    env_file = os.environ.get("PRIVATE_NAMES_FILE")
    if explicit is not None:
        path = explicit
    elif env_file:
        path = Path(env_file)
    else:
        path = Path.home() / ".cache" / "hq" / "public-ready-client-names.txt"
    if not path.is_file():
        return []
    try:
        return [line.strip() for line in path.read_text(encoding="utf-8").splitlines() if line.strip()]
    except OSError:
        return []


def anonymize_name(
    raw_name: str,
    app_dir: Path,
    index: int,
    *,
    generic: bool,
    private_names: Sequence[str],
) -> str:
    """Return a public-safe display name for an app."""
    if generic:
        return f"app-{index}"
    needles = [needle for name in private_names if (needle := _fold(name))]
    haystack = _fold(f"{raw_name} {app_dir}")
    if any(needle in haystack for needle in needles):
        return f"client-app-{index}"
    return raw_name


def _iter_source_files(app_dir: Path) -> Iterable[Path]:
    for dirpath, dirnames, filenames in app_dir.walk():
        dirnames[:] = sorted(name for name in dirnames if name not in _SKIP_DIRS and name not in _TEST_DIRS)
        if dirpath != app_dir and "package.json" in filenames:
            # A nested workspace package is scanned as its own app when it depends on `@evocaslab/ui`.
            dirnames.clear()
            continue
        for filename in sorted(filenames):
            if filename.endswith(_TEST_FILE_SUFFIXES):
                continue
            path = dirpath / filename
            if path.suffix in _SOURCE_EXTS:
                yield path


def scan_app(app_dir: Path, name: str, kit_version: str, catalog: frozenset[str]) -> AppReport:
    """Scan one consumer app for `@evocaslab/ui` imports and local component copies."""
    catalog_index = build_catalog_index(catalog)
    shared_used: set[str] = set()
    copies: list[LocalCopy] = []

    for source_path in _iter_source_files(app_dir):
        try:
            text = source_path.read_text(encoding="utf-8")
        except (OSError, UnicodeDecodeError):
            continue
        shared_used.update(extract_ui_imports(text))
        if source_path.suffix == ".vue":
            rel_path = source_path.relative_to(app_dir).as_posix()
            matched = match_local_component(rel_path, text, catalog, catalog_index)
            if matched is not None:
                copies.append(matched)

    if "UiBrand" in shared_used:
        # In an app that has the shared lockup, a brand component without any text is the art of its `logo` slot.
        copies = [
            copy
            for copy in copies
            if copy.shared != ("UiBrand",) or "{{" in (app_dir / copy.path).read_text(encoding="utf-8")
        ]
    copies.sort(key=lambda item: (item.path, item.shared))
    return AppReport(
        name=name,
        kit_version=kit_version,
        shared_used=tuple(sorted(shared_used)),
        copies=tuple(copies),
    )


def _copies_by_shared(reports: Sequence[AppReport]) -> list[tuple[str, int, list[tuple[str, LocalCopy]]]]:
    grouped: dict[str, list[tuple[str, LocalCopy]]] = {}
    for report in reports:
        for copy in report.copies:
            primary = copy.shared[0]
            if primary not in grouped:
                grouped[primary] = []
            grouped[primary].append((report.name, copy))
    rows = [(shared, len({app for app, _ in items}), items) for shared, items in grouped.items()]
    return sorted(rows, key=lambda row: (-row[1], -len(row[2]), row[0]))


def render_text(reports: Sequence[AppReport]) -> str:
    """Format app reports as plain text."""
    if not reports:
        return "No consumer apps depending on @evocaslab/ui found.\n"
    lines: list[str] = []
    for report in reports:
        lines.append(
            f"{report.name} ({report.kit_version}): "
            f"{len(report.shared_used)} shared used, {len(report.copies)} local copies",
        )
        if report.shared_used:
            lines.append(f"  used: {', '.join(report.shared_used)}")
        lines.extend(f"  copy: {copy.path} -> {' / '.join(copy.shared)} ({copy.reason})" for copy in report.copies)
    summary = _copies_by_shared(reports)
    if summary:
        lines.extend(["", "Copies by shared part:"])
        lines.extend(f"  {shared}: {len(items)} in {app_count} app(s)" for shared, app_count, items in summary)
    return "\n".join(lines) + "\n"


def _markdown_app_detail(report: AppReport) -> list[str]:
    used_text = ", ".join(f"`{name}`" for name in report.shared_used) if report.shared_used else "none"
    lines = [
        "",
        f"### {report.name} (`{report.kit_version}`)",
        "",
        f"- Shared parts used ({len(report.shared_used)}): {used_text}",
    ]
    if not report.copies:
        lines.append("- Local copies: none")
        return lines
    lines.append(f"- Local copies ({len(report.copies)}):")
    lines.extend(
        f"  - `{copy.path}` -> {' / '.join(f'`{name}`' for name in copy.shared)} ({copy.reason})"
        for copy in report.copies
    )
    return lines


def render_markdown(reports: Sequence[AppReport]) -> str:
    """Format app reports as Markdown tables suitable for `docs/assortment-gaps.md`."""
    if not reports:
        return "No consumer apps depending on `@evocaslab/ui` found.\n"
    lines: list[str] = [
        "## Consumer apps",
        "",
        "| App | Kit version | Shared parts used | Local copies |",
        "| --- | --- | --- | --- |",
    ]
    lines.extend(
        f"| {report.name} | `{report.kit_version}` | {len(report.shared_used)} | {len(report.copies)} |"
        for report in reports
    )
    summary = _copies_by_shared(reports)
    if summary:
        lines.extend(
            [
                "",
                "## Local copies by shared part",
                "",
                "| Shared part | Apps | Copies | Matches |",
                "| --- | --- | --- | --- |",
            ],
        )
        lines.extend(
            f"| `{shared}` | {app_count} | {len(items)} | "
            f"{'; '.join(f'{app}: `{copy.component}.vue`' for app, copy in items)} |"
            for shared, app_count, items in summary
        )
    lines.extend(["", "## Per-app details"])
    for report in reports:
        lines.extend(_markdown_app_detail(report))
    return "\n".join(lines) + "\n"


def render_json(reports: Sequence[AppReport]) -> str:
    """Format app reports as JSON."""
    payload = {
        "apps": [
            {
                "name": report.name,
                "kitVersion": report.kit_version,
                "sharedUsed": list(report.shared_used),
                "copies": [
                    {
                        "path": copy.path,
                        "component": copy.component,
                        "shared": list(copy.shared),
                        "kind": str(copy.kind),
                        "reason": copy.reason,
                    }
                    for copy in report.copies
                ],
            }
            for report in reports
        ],
    }
    return json.dumps(payload, indent=2) + "\n"


def render_use(reports: Sequence[AppReport], catalog: frozenset[str], counted: date) -> str:
    """Count the apps that import each catalog part: numbers only, never an app's name (docs/app-use.json)."""
    use = {name: sum(name in report.shared_used for report in reports) for name in sorted(catalog)}
    return json.dumps({"counted": counted.isoformat(), "apps": len(reports), "use": use}, indent=2) + "\n"


def default_roots() -> list[Path]:
    """Resolve scan roots from `$UI_APP_ROOTS`, `$HQ_ROOT/repos`, or the parent directory."""
    env_roots = os.environ.get("UI_APP_ROOTS")
    if env_roots:
        return [Path(part) for part in env_roots.split(os.pathsep) if part]
    hq_repos = Path(os.environ.get("HQ_ROOT") or Path.home() / "dev" / "hq") / "repos"
    if hq_repos.is_dir():
        return [hq_repos]
    return [Path.cwd().parent]


def _mask_copies(report: AppReport) -> AppReport:
    """Hide file names: a name like `<Product>ConfirmDialog.vue` tells which app it is."""
    masked = tuple(
        replace(copy, path=f"copy-{number}.vue", component=f"copy-{number}")
        for number, copy in enumerate(report.copies, start=1)
    )
    return replace(report, copies=masked)


def scan_roots(
    roots: Sequence[Path],
    *,
    catalog_path: Path = DEFAULT_CATALOG,
    generic: bool = False,
    private_names: Sequence[str] = (),
) -> list[AppReport]:
    """Discover and scan all consumer apps under `roots`."""
    catalog = load_catalog(catalog_path)
    apps = discover_apps(roots)
    reports = [
        scan_app(
            app_dir,
            anonymize_name(raw_name, app_dir, index, generic=generic, private_names=private_names),
            kit_version,
            catalog,
        )
        for index, (app_dir, raw_name, kit_version) in enumerate(apps, start=1)
    ]
    return [_mask_copies(report) for report in reports] if generic else reports


def main(
    roots: Annotated[
        list[Path] | None,
        typer.Argument(help="App or workspace directories to scan (default: $UI_APP_ROOTS or $HQ_ROOT/repos)."),
    ] = None,
    *,
    output_format: Annotated[
        OutputFormat,
        typer.Option("--format", help="Output format: text, markdown, json, or use (docs/app-use.json)."),
    ] = OutputFormat.TEXT,
    generic: Annotated[
        bool,
        typer.Option("--generic", help="Replace every app and file name with a number (for public docs)."),
    ] = False,
    catalog: Annotated[
        Path,
        typer.Option("--catalog", help="Path to docs/components.json."),
    ] = DEFAULT_CATALOG,
    private_names_file: Annotated[
        Path | None,
        typer.Option("--private-names", help="Optional newline-separated list of private names to mask."),
    ] = None,
) -> None:
    """List kit version, shared parts used, and local copies for each consumer app."""
    target_roots = list(roots) if roots else default_roots()
    missing = [path for path in target_roots if not path.exists()]
    if missing:
        for path in missing:
            typer.echo(f"app_copies: path does not exist: {path}", err=True)
        raise typer.Exit(2)
    if not catalog.is_file():
        typer.echo(f"app_copies: catalog not found: {catalog}", err=True)
        raise typer.Exit(2)

    names = load_private_names(private_names_file)
    reports = scan_roots(target_roots, catalog_path=catalog, generic=generic, private_names=names)
    if output_format == OutputFormat.USE:
        typer.echo(render_use(reports, load_catalog(catalog), datetime.now(UTC).date()), nl=False)
    elif output_format == OutputFormat.MARKDOWN:
        typer.echo(render_markdown(reports), nl=False)
    elif output_format == OutputFormat.JSON:
        typer.echo(render_json(reports), nl=False)
    else:
        typer.echo(render_text(reports), nl=False)


if __name__ == "__main__":
    typer.run(main)
