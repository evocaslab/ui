# Assortment gaps: what the apps build locally that `ui` lacks

Updated 2027-01-01 from `just q-app-copies --generic` (apps named generically) and the adoption of five local copies
in three apps the same day. Each entry is checked against [boundaries.md](boundaries.md): a need only one app has stays
in that app. Run the command again for the current numbers; the `app-copies` chore does it weekly.

## Local copies left, by shared part

Ten apps depend on the kit; six have 11 likely copies between them. A match by role needs a look before replacing.

| Shared part | Apps | Matched by | Note |
| --- | --- | --- | --- |
| `UiCollapsible` | 2 | role | a disclosure button with `aria-expanded` |
| `UiBrand` | 1 | name | |
| `UiSecurityPanel` | 1 | name | kept local: a card cannot be hidden (gap 2 below) |
| `UiDateTimeField` | 1 | name | kept local: a date alone cannot count as 00:00 |
| `UiTimeField` | 1 | name | kept local: a 12-hour time without AM or PM is accepted |
| `UiNativeConfirmDialog` | 1 | role | kept local: no dialog with only "Close", and no wider one |
| `UiTabs` | 1 | role | |
| `UiAddressSearch` | 1 | name | |
| `UiImportDialog` | 1 | name | |
| `UiPageHelp` | 1 | name | |

## What the shared parts lack, found by adopting them

| # | Gap | Apps | Decision |
| --- | --- | --- | --- |
| 1 | `UiBrand`: `logo-size` for a plain logo, a tagline that wraps, a stacked phone layout, sized slot art | 2 | **build**: `B-270101-brand-lockup-logo-size-and-wrapping` |
| 2 | `UiSecurityPanel`: hide any card, slots for the password proof and other account blocks | 2 | **build**: `B-270101-security-panel-optional-cards-and-slots` |
| 3 | An icon part for an app's own SVG path set (each app has its own wrapper) | 3 | **build** `UiIcon`: `B-270101-ui-icon-for-app-path-sets` |
| 4 | A native dialog that is not a two-answer question (also without Vuetify) | 1 | **stay** until a second app needs it |
| 5 | `UiDateField` among Vuetify fields needs local CSS; `UiTimeField` and `UiDateTimeField` differ in input rules | 1 | **stay** until a second app needs it |

## Earlier decisions

The stale-tab notice and the account security panel are built (`UiStaleTabNotice`, `UiSecurityPanel`). The
filtered-overview hint stays covered by `UiListState` and `UiSummaryChips`. The example-data dialog, CSV tools,
email-verify prompt, change-email dialog, typed confirm-delete dialog and notices list stay in their apps.
