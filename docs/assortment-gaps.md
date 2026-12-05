# Assortment gaps: what the apps build locally that `ui` lacks

A grep of the managed apps' Vue code (2026-11-29, apps named generically) for local components. Each entry is checked
against [boundaries.md](boundaries.md): a need only one app has stays in that app. Decisions: **build** (a backlog item
holds the Done-when lines and tests), **stay** (in the app), **adopt** (`ui` already has it; the app switches).

## Seen in two or more apps, no `ui` counterpart

| Need | Apps | Decision | Why |
| --- | --- | --- | --- |
| Stale-tab notice (a snackbar when the tab's data is older than the server's) | 2 | **build** `UiStaleTabNotice`: [B-261205-stale-tab-notice](backlog/B-261205-stale-tab-notice.md) | Generic: it takes a `stale` flag and emits `refresh`. `UiServerOlderNotice` is the other direction (server older than the client) and does not cover it. |
| Account security panel (factors, sessions, recovery in one section) | 2 | **build** `UiSecurityPanel`: [B-261205-security-panel](backlog/B-261205-security-panel.md) | The parts exist (`UiCredentialList`, `UiRecoveryCodes`, `UiTotpSetup`, `UiSecondFactorBanner`); the panel composes them with slots, no fetching. |
| Filtered-overview hint ("filters hide N items, clear") | 2 | **stay**, for now: covered by `UiListState` (`active` filters, clear action) and `UiSummaryChips` | Re-check when an app shows the hint above a populated list, not in the empty state; then add a prop, not a component. |
| Example / sample-data dialog | 2 | **stay** | The dialog's shell is `UiConfirmDialog` / `UiDetailsDialog`; what it says and loads is the app's domain. |

## Seen in one app only (stays in the app until a second app needs it)

CSV import dialog and tools, import help, email-verify prompt, change-email dialog, typed confirm-delete dialog,
notices list.

## Already in `ui`, apps keep local copies (adoption, not assortment)

About dialog, date and time fields, step-up dialog, confirm dialog, relative time, refresh button, recovery codes,
password field, page header, offline banner, details dialog, command palette, server-older notice, update prompt,
TOTP setup, language switch, brand mark, account menu, nav item, second-factor enrol banner.

One adoption item per app lives in that app's repo, filed from HQ (`area: review`); this page is the source list.
