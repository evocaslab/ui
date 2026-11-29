---
id: B-261102-ui-gaps-from-hq-adoption
status: blocked
requested: 2026-11-02
area: product
priority: 0
size: m
---

# `ui` gaps found while adopting it in HQ web

HQ web adopted `evocaslab/ui` v0.12.0 for dialogs, unsaved guard, paging, URL state, disclosure and the announcer
(landed 53202e7). Parts HQ keeps because `ui` does less; each is a request for `ui`, not an HQ task:

- **`UiPasswordField` / `UiTextField` do not match Vuetify forms.** They use `Canvas` / `CanvasText` and their own box, so
  a sign-in or setup form with `v-text-field`s next to them looks mixed (no floating label, other border and focus
  ring). They also lack `persistent-hint`, `error-messages` (a list) and forward `data-testid` to the `<input>`, not
  the root. HQ keeps its `PasswordField.vue` (`v-text-field` plus a reveal button). Wanted: a variant that renders a
  Vuetify field (or CSS variables that follow Vuetify's theme), so a host with Vuetify can adopt it.
- **Shell** (`ui` shell vs `AppShell.vue`): HQ's has a remembered rail mode, nav badges and tooltips, an animated brand
  mark, a command palette and an account menu with theme, language, about and sign-out. `ui`'s shell has none of these;
  HQ keeps its own. Wanted in `ui` first: rail mode and nav badges.
- **Kept in HQ, richer than `ui` 0.13**: `RefreshButton` (Vuetify tooltips, "updated x ago", menu of intervals) and
  `RelativeTime` (ago / yesterday / date within a week, date-only values shown as that day in any zone, "—" for empty).
  Wanted in `ui`: the same behaviour in `UiRelativeTime` and an "updated x ago" slot in `UiRefreshButton`.

Fixed in `ui` 0.14 and adopted in HQ: collapsible `variant` and storage prefix, wider peer ranges (`AppCollapsible`
is now `UiCollapsible variant="card"`).

Checked again with `ui` v0.20.0 (2026-11-02), nothing else adopted:

- **Password fields (v0.15-v0.18)**: `--ui-field-bg/fg/error` and `errors` now exist and `UiPasswordField` works with
  HQ's i18n through `uiShellConfigKey`, but on the real login screen (desktop) it is a bordered box with its label above
  the box, next to HQ's Vuetify username field (filled, floating label). A mixed form looks worse than one style, so
  `PasswordField.vue` stays. Wanted: a floating-label / filled look (a `variant` prop or variables) that matches
  Vuetify; then `UiNewPasswordField` fits the setup and settings pairs.
- **`UiStatCard`, `UiServerOlderNotice`, `UiUpdatePrompt`, `UiErrorSnack`**: thinner than HQ's `StatCard` (header icon,
  caption, chips and actions slots, attention accent, skeleton, error), `ServerOlderSnackbar` and `StaleTabSnackbar`
  (Vuetify snackbars with actions). Wanted in `ui`: those slots and states.

Checked with `ui` v0.22.0 (2026-11-02): `UiFormDialog` and `UiAboutDialog` adopted (HQ's `FormDialog` and `AboutDialog`
deleted; shell texts `cancel`, `close`, `submitHint` come from HQ's i18n; HQ's `VersionCard` and brand mark go in the
slots). Still kept:

Checked with `ui` v0.23.0 (2026-11-02): `UiDetailsDialog` (its `link` slot renders HQ's router link; `DetailsDialog.vue`
stays a thin wrapper for that) and `UiListPager` (numbered pages; the `size` slot holds HQ's Vuetify select) adopted;
pager and details texts come from HQ's i18n through `uiShellConfigKey`. Still kept:

Checked with `ui` v0.25.0 (2026-11-02): v0.24 added the attribute pass-through, the `UiStatCard` default slot,
`valueTestid` and "1 row"; v0.25 added `--ui-*` look variables and the `ui-material` preset; the optimizer note is in the
README. HQ's pin is v0.25.0. Kept, because the look still differs from Vuetify and the page specs depend on it:

- **`UiLoadSection`** vs `LoadSection`: one `data-testid` goes to both the placeholder and the error box (HQ's specs read
  `<id>-skeleton` and `<id>-error`), the placeholder is a plain block (HQ: Vuetify skeleton `type`), and the error is a
  bordered box with a text button (HQ: `v-alert` with an icon). Wanted: a `testid` that gets `-skeleton` / `-error`
  suffixes, and an error that takes an icon slot.
- **`UiStatCard`** vs `StatCard` (Home): HQ's card has a tonal icon avatar, a title row above the number and the error
  accent from `web-ux.md` (Cards); `ui`'s is a label above the number in a bordered group, so adopting it would change
  Home's look. Wanted: a header layout (icon avatar + title) variant, or HQ accepts the plain look (maintainer's call).

## Progress (2026-11-06, R-2611061228-a223)

- Done in v0.32.0: `UiLoadSection` `testid` (`-skeleton` / `-error`) and `icon` slot; `UiRelativeTime` `timeZone`.
- Earlier (v0.30.0-0.31.0): day-only, `absoluteAfterDays`, `empty`; `UiConfirmDialog` busy, error, field slot, subtitle, icons;
  `useAutoRefresh` options; `UiRefreshButton` `updatedAt`; `usePageTitle` parts and the owner-restore fix.
- Asked (safe default taken: nothing built): [hq#248](https://github.com/evocaslab/hq/issues/248) `UiConfirmDialog` close guard,
  [hq#249](https://github.com/evocaslab/hq/issues/249) `UiStatCard` header variant,
  [hq#250](https://github.com/evocaslab/hq/issues/250) tap-to-open exact time in `UiRelativeTime`.
- Still open without a question yet: a Vuetify look for `UiPasswordField` / `UiTextField` (floating label, filled),
  shell rail mode and nav badges, `UiRefreshButton` and `UiPageHeader` Vuetify-style views.

## Progress (2026-11-06, later)

- Done: `variant="filled"` on `UiTextField` / `UiPasswordField` (floating label, tinted box). Shell rail mode
  (`useRailMode`) and nav badges already exist in `UiNav`; HQ can adopt them.
- Left, not waiting on #5-#7: `UiRefreshButton` and `UiPageHeader` Vuetify-style views; HQ checks the filled variant
  against its login screen, then drops `PasswordField.vue`.

## Progress (2026-11-12)

- Done (unreleased): `UiRefreshButton` `icon` slot and `compact` (icon-only); `UiPageHeader` `icon` slot. HQ can adopt
  them with its own icons. Nothing `ui`-side is left; the item stays for HQ's adoption check of the filled variant,
  rail mode and nav badges (HQ's task), so it is parked as `blocked` on that.
