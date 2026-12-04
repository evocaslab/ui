# App shell v2: navigation layouts, menu modes, user block, about and problem reports

Design note for B-261203-ui-app-shell-v2-nav-layouts (HQ backlog; request R-2612031110-9ef1), 2026-12-04. The
maintainer wants one shared shell that every web app uses as a block: menu layouts and modes, counters with group
roll-up, a user block, an about dialog with the brand and a way to report a problem from it. The two big apps (HQ web
and the client app) then delete their own copies. Each question below has its options, one recommendation and a
default. Web research: [Sources](#sources).

## What exists (v0.64.0)

- `UiAppShell`: a skip link, a top bar (`banner`), a menu panel (`aside` holding the `nav`), `main`, an optional
  `footer` and a `tabbar` slot (a `UiTabBar` shown only below `breakpoint`). One breakpoint, 1024 px: below it the menu
  is a modal drawer, above it the menu has three modes (`MenuMode`: `expanded`, `rail`, `hidden`). `hidden` already
  has the hover reveal: an overlay that opens 150 ms after the pointer reaches the menu button, closes 300 ms after it
  leaves, opens on keyboard focus and stays open on a click (`src/shell/navReveal.ts`). The mode is stored in the
  browser under `ui.rail.<key>.v1` (`src/nav/rail.ts`) or controlled with `v-model:menu`.
- `UiNav` from a definition (`defineNav`: groups of items with `badge`, `badgeLabel`, `permission`, `activeFor`):
  `aria-current="page"`, collapsible groups (`UiCollapsible`, the current group opens, each remembered), Up/Down/Home/End
  between links (every link is also a Tab stop). Groups have no icon, items have no children, a collapsed group shows
  no count.
- `UiNavFooter`: the version and About row, the collapse control. `UiAboutDialog`: a title, `UiVersionInfo` (page,
  server and API rows, "differs from the server"), a slot. `UiUserMenu`: an avatar button that opens a disclosure
  panel (name, role, email, `account` slot, theme, language, versions, the update prompt, Sign out).
- `UiBrand` (logo, name, tagline, env badge, `busy` with `UiLogoLoader`), `UiShortcutsHelp` (the "?" dialog from the
  shared shortcut registry), `UiCommandPalette`, `UiTabBar`, the start-page and location codec
  ([pins and saved views](pins-and-saved-views.md)).
- Brand files come from brandforge: `brand.yaml` holds `name`, `tagline`, `mission`, and an animated SVG keeps every
  effect inside `prefers-reduced-motion: no-preference`, so reduced motion shows the still frame.
- HQ web still has its own Vuetify frame (`layouts/AppShell.vue`, `AccountMenu.vue`, `NavItemLink.vue`,
  `VersionCard.vue`, `VersionStamp.vue`, `BrandMark.vue`). The client app has an adoption branch on `UiAppShell` v1
  that is not landed (it waited for the hidden mode, which v1 now has) and its own version card, account menu and nav.

So v2 is mostly additive: a tablet band, a `side`, a fourth mode, nested and rolled-up counters, a fuller user panel,
a branded about dialog and a new problem report. No component is replaced.

## 1. Layouts: sides, bands and who chooses

**Options.** (a) Keep one layout: menu on the left, bar on top, drawer below 1024 px. (b) A `side` (`start` or
`end`) for the menu, plus the bottom tab bar on phones, chosen per app with an optional per-user override. (c) A free
grid where an app places menu, bar and panels anywhere.

**Recommendation: (b).** One shell with fixed regions, the menu on the `start` or the `end` side, and three width bands
taken from the Material 3 window classes:

| Band | Width | Menu | Bottom |
| --- | --- | --- | --- |
| Phone | under 600 px | modal drawer from the menu button | `UiTabBar` with 3 to 5 destinations, when the app gives them |
| Tablet | 600 to 1023 px | icon rail; hover or the menu button opens the full menu as an overlay (mode `hover`, question 2) | none |
| Desktop | from 1024 px | the user's mode (question 2) | none |

- `side: "start" | "end"` mirrors the grid with logical properties (`inset-inline-start`), so a right-to-left
  language gets the mirrored layout for free and `end` is the same code. The menu stays first in the DOM after the bar
  either way, so the focus order does not depend on the side.
- The bottom bar is the existing `tabbar` slot. New: a nav item may say `tabbar: true`, and `UiAppShell` can build the
  tab bar from the same definition (`navTabs(groups)`), so an app keeps one list. More than 5 such items is a dev
  warning; the rest stay in the drawer.
- Per app: props `side`, `sides` (what a user may choose, default `["start"]`), `bands` (override `{ tablet: 600,
  desktop: 1024 }`). Per user: the chosen side and mode go into a `ShellPrefsStore` (question 2). A user choice is
  offered only when the app allows more than one side.
- A right panel for page details (a `complementary` region) is a page concern, not the shell's: out of scope; a page
  uses its own layout or `UiDetailsDialog`.

**Default:** `side="start"`, users cannot change the side, bands 600 and 1024, no tab bar unless items opt in.
`breakpoint` (v1) stays as an alias of `bands.desktop`.

## 2. Menu modes and memory

**Options.** (a) Keep `expanded` / `rail` / `hidden`. (b) Four modes: `full`, `compact` (icons), `hover` (icons that
expand as an overlay on hover or focus, with a pin) and `hidden`. (c) Make the hover expand a flag on `compact`.

**Recommendation: (b), with the v1 names kept as stored values.**

- `full` = v1 `expanded`, `compact` = v1 `rail`, `hidden` = v1 `hidden` (the menu button in the bar, hover reveal as
  today). New: `hover`, the Carbon and GitLab pattern: the icon rail stays in the page; resting the pointer on it
  (open 150 ms, close 300 ms, the delays of `navReveal`) or focusing an entry with the keyboard widens it over the
  page, never pushing the content. A pin button at the top of the overlay switches to `full` (pinned pushes, unpinned
  floats). Users of other tools complain about a hover panel they cannot turn off, so `compact` stays as the "icons,
  no surprise" mode.
- One mode control in the menu foot replaces the collapse row: a small disclosure with the four modes as radio
  buttons, named "Menu: compact"; a new shortcut `[` (the sidebar key of several common tools) switches between the
  last two modes used, and the app may register its own (the client app's `Alt+M` for `hidden`).
- Memory: `ShellPrefsStore` with the same shape as `SavedViewsStore` and `PinsStore` (`read`, `write`, optional
  `version`), holding `{ mode, side }`. `browserShellPrefsStore` on `ui.shell.<key>.v2` is the default and reads the v1
  key once (`true` → `compact`, `false` → `full`, `"hidden"` → `hidden`). An app with server-side preferences passes
  its own store, so the choice follows the user to another device.
- The mode applies on desktop only; tablet is always `hover` (or `hidden` when the user chose it), phone always the
  drawer.

**Default:** `full` on desktop for a new user, remembered in the browser; the type `MenuMode` gains the new names and
keeps `expanded` and `rail` as deprecated aliases for one minor version (Migration line).

## 3. Counters, groups and roll-up

**Options.** (a) Badges on items only (today). (b) Group icons, one level of nesting, and a roll-up of the hidden
counts onto the closed parent. (c) Arbitrary depth with a tree widget.

**Recommendation: (b).** The navigation stays a list of links with disclosure groups (the APG's disclosure
navigation, not `role="menu"` and not a tree, both heavier than site navigation needs).

- `NavGroup` gets `icon` (shown in the group header and as the only mark in the rail), `NavItem` gets `icon` and
  `items` (children, one level: Settings > Users, Roles). Depth stops at group > item > child.
- `badge` gets a kind: `badgeKind: "count" | "dot"` (default `count` for a number, `dot` for a string flag). Material
  3 has the same two: a small dot for "something new" and a large badge with a capped number. Do not mix both in one
  menu without reason.
- Roll-up: a closed group, an item with closed children, and every group in the rail or `hover` mode show the sum of
  the hidden numeric counts; when only dots are hidden, a dot. The cap is `99+` (a nav is narrow; Material's 999+ is for
  a bar icon); the full number stays in the accessible name. Items may opt out with `rollUp: false` (a total that is
  not news, such as "412 orders").
- Accessible names: the visible badge is `aria-hidden`; the link or group button carries the count in its name ("Inbox,
  3 unread" from `badgeLabel`, and for a group "Work, 5 new inside" from a shell text with the sum). No live region on
  badges: a count that ticks would chatter. An app that wants one announcement uses the toast host.
- Pure helper `rollUpBadges(groups, opened)` in `navDefinition.ts`, so the rule has unit tests without a DOM.

**Default:** roll-up on, cap 99+, `badgeKind` inferred from the value.

## 4. User block

**Options for the place.** (a) Top right in the bar (today, common in admin tools, always reachable on a phone).
(b) Bottom of the menu (chat and project tools), which frees the bar but is hidden in the rail and the drawer. (c) Both,
the app chooses.

**Recommendation: (a) by default, (b) as `userPlacement="menu"` on desktop only.** On a phone and a tablet the block is
always in the bar; in the menu foot on desktop it shows the avatar and the name (avatar only in `compact`), and the
same panel opens upward.

**What the button shows:** the avatar (image, else initials), plus the name on desktop when `userPlacement="menu"`; the
update dot as today. Role, groups and permissions never go in the button: they are long and change rarely.

**Panel content, in this order** (still a disclosure with a labelled region, not an ARIA menu, because it holds form
controls):

1. Identity: avatar, name, email, role (one line each, the role as text, not colour).
2. Access summary (new, optional `access` prop): groups as short chips and one line "12 permissions" that discloses
   the list; for a reviewer it answers "why can I not see X". The app decides what to show.
3. Account links: the `account` slot (profile, security and second factor, sessions).
4. Preferences: theme, language, and (new) menu side and mode when the app allows a choice, time zone when the app
   passes one.
5. Help: "Keyboard shortcuts" (opens `UiShortcutsHelp`, shows `?`), "About and version" (emits `about`), "Report a
   problem" (emits `report`, question 5).
6. The update prompt, when an update is waiting (kept above Sign out so it is seen).
7. Sign out, last, after a separator.

**Default:** placement `bar`, no access summary unless `access` is given, Help rows shown when their handler is bound.

## 5. About dialog and problem reports

**Options for the form.** (a) Keep the small dialog. (b) A branded dialog, with the same content as a component an app
can also mount on an `/about` page. (c) A page only.

**Recommendation: (b).** `UiAboutPanel` holds the content; `UiAboutDialog` wraps it (opened from the menu foot, the
user panel, a shortcut); an app may route `/about` to the panel too (shareable, readable when the dialog cannot open).

Content, top to bottom:

- **Brand hero:** the logo slot or `logoSrc` (brandforge's animated SVG via `<img>`, its own reduced-motion block
  shows the still frame), the name, `tagline` and `mission` (a `brand` prop with the brand.yaml field names, so an app
  passes its generated brand data unchanged). The animation plays once on open and lasts under 5 s (no pause control
  needed under WCAG 2.2.2); a "Replay" button only when it is animated; under `prefers-reduced-motion` it does not
  play.
- **Version and build:** `UiVersionInfo` rows (page, server, API) as today, with the time zone named next to times
  (B-261119-version-dialog-shared-and-real-versions).
- **Diagnostics:** "Copy diagnostic info" (plain text, the same fields as the report below).
- **Actions:** "Report a problem" (primary when bound), What's new (when `UiWhatsNew` is used), Close.

**Who sees what.** Two levels, chosen by the app from the user's role (`detail: "basic" | "full"`):

- `basic`, everyone, also signed out: app name, version, short commit, build date, page vs server match, and the
  diagnostic copy. That is all a problem report needs.
- `full`, staff: plus the server's build fields the app passes (environment, host, uptime, dirty flag, feature flags)
  as a key-value list.

**The report, name proposal.** Names in use: "Report issue" (code editors), "Send feedback" (consumer apps), "Report a
problem", "Bug report". **Proposal: "Report a problem"** on screen (plain, covers "something is wrong" without the
word bug), `ProblemReport` as the type, `UiProblemReport` as the dialog, `buildProblemReport()` as the helper.

- Prefilled fields: app and version (page, server, build), the page as the location codec writes it (path plus
  allow-listed query keys; ids in the path stay, free text and tokens go), the page title, user id, name and role
  (email only when the app passes it), browser (user agent, `userAgentData` brands when present), viewport and zoom,
  language, time zone, colour scheme, reduced motion, time in UTC and local, and the last few error toasts from
  `UiToastHistory` (each one a tick box, off by default).
- The user writes "What happened" and "What did you expect", sees every prefilled field in a disclosure and can untick
  any. Values that look like secrets (`token=`, a `Bearer` header, long base64) are replaced by `[redacted]` before display.
- Submit: the app passes `submit(report) => Promise<{ id?: string; url?: string }>`; the library never posts. HQ web
  turns it into a backlog item or a GitHub issue; the client app into its own ticket. Without `submit` the dialog
  offers "Copy as text" and, when the app gives `issueUrl`, a prefilled new-issue link (GitHub's `title` and `body`
  query parameters; long bodies are cut and the copy button says so).
- Entry points: About dialog, user panel Help row, the command palette ("Report a problem"), and `UiErrorPage` /
  `UiErrorSnack` ("Report" next to an unexpected error, with that error ticked).

**Default:** `detail="basic"`; Report a problem shown only when `submit` or `issueUrl` is given.

## 6. Accessibility

**Recommendation:** keep v1's structure and add what the request names.

- **Landmarks:** one `banner` (the bar), one `navigation` per menu, each labelled ("Main menu"; the tab bar
  "Sections"), `main`, `contentinfo` only for a real footer. The `aside` around the menu becomes a plain `div`: the
  `nav` is the landmark, and a complementary wrapper adds noise.
- **Skip links:** two, first in the page: "Skip to content" (to `main`) and "Skip to menu" (to the current entry);
  visible on focus.
- **Focus order:** skip links, bar (menu button, brand, title, actions, search, status, tools, user), menu, main,
  footer, tab bar. The same for `side="end"` (the DOM order does not follow the visual side).
- **Roving focus in the menu:** the menu is one Tab stop (the current entry, else the first), as in the APG treeview
  navigation example, but with disclosure semantics: Up/Down move, Home/End jump, Right opens a closed group or item
  (focus stays) or moves into an open one, Left closes or moves to the parent, a letter jumps to the next entry that
  starts with it. Screen-reader browse mode still sees every link.
- **Hotkeys:** every shortcut is in the shared registry, so `UiShortcutsHelp` ("?") lists them; a control with a
  shortcut shows it in its tooltip as `<kbd>` and in `aria-keyshortcuts`. Single-key shortcuts (`[`, `?`, `g` chords)
  are off while typing in a field and can be switched off in the user panel (WCAG 2.1.4).
- **Motion:** the overlay widening and the drawer slide are short transforms and become instant under
  `prefers-reduced-motion`; the logo shows its still frame.
- **Forced colours and contrast:** selected and current entries use `SelectedItem`; badges keep a border so a count is
  not colour alone. Targets stay 44 px, also in `compact`.

## 7. Test plan

- **Unit (Vitest):** `rollUpBadges` (sums, dots, cap, opt-out, permissions), the prefs store and the v1 key migration,
  mode and band resolution, roving focus keys on `UiNav`, `buildProblemReport` (allow-listed query, redaction, no
  email unless given), the about detail levels; axe on every mount as today.
- **E2E (Playwright, the demo's shell page):** keyboard path (skip links, one Tab stop in the menu, Esc, focus return),
  hover mode (open and close delays, pin), mode persistence over a reload, the tab bar from the definition,
  `side="end"`, reduced motion (no transition, logo still), forced colours.
- **Screenshots** at three widths, light and dark: phone 390 x 800 (drawer closed and open, tab bar, user panel full
  width, report dialog), tablet 768 x 1024 (rail, hover overlay open), desktop 1280 x 900 (full, compact, hover open,
  hidden revealed, `side="end"`, rolled-up group, user panel in the bar and in the menu, about dialog both levels). The
  worst-case spec at 320 px for the bar and the report dialog.

## 8. Migration

- **The library:** additive in a minor release; `MenuMode` aliases and `breakpoint` alias keep v1 code compiling; the
  `aside` to `div` change and the new skip link get a CHANGELOG line (screen-reader output changes). The Migration
  line lists the renamed modes.
- **HQ web:** replace `layouts/AppShell.vue` with `UiAppShell` (its `groupNav()` becomes `defineNav`, its inbox count
  becomes the item badge), `AccountMenu.vue` with `UiUserMenu`, `VersionCard.vue` and `VersionStamp.vue` with the about
  panel and `UiNavFooter`, `NavItemLink.vue` with the `link` slot; keep its command palette for now. Report a problem
  submits to its own API as a backlog item. Delete the replaced files.
- **The client app:** rebase its open adoption branch on v2 (the hidden mode it waited for exists), map its own
  shortcut to `hidden`, replace its version card and account menu, pass its server-side preferences as the
  `ShellPrefsStore`. Its own rules and gate apply.
- **Apps already on v1** (two smaller apps) and the disabled one: an adoption item each, small (props only).

## Build slices

Each is a backlog item in this repo (`area: components`), in this order; 1 to 3 can run in parallel.

1. **B-261204-shell-bands-and-side.** Done when: the tablet band shows the icon rail with the hover overlay; `side`
   end mirrors the menu; `bands` and the `breakpoint` alias work; `navTabs` builds the tab bar from `tabbar: true`
   items. Tests: band resolution at 599/600/1023/1024 px, `side="end"` DOM order unchanged, tab bar from the
   definition, screenshots at three widths.
2. **B-261204-shell-menu-modes-and-prefs.** Done when: the four modes work on desktop; `hover` widens over the page
   with a pin; the foot has the mode chooser; `ShellPrefsStore` and `browserShellPrefsStore` remember mode and side and
   read the v1 key. Tests: each mode's layout, hover delays and pin, keyboard focus opens the overlay, v1 key migration,
   async store with a stale version, persistence over a reload (e2e).
3. **B-261204-nav-icons-nesting-rollup.** Done when: groups and items take icons, items take one level of children,
   badges have a kind, closed parents and the rail show the rolled-up sum (cap 99+) with the count in the accessible
   name. Tests: `rollUpBadges` cases, names with counts, opt-out, permissions hide a child and its count, axe, forced
   colours.
4. **B-261204-nav-roving-focus-and-skip-links.** Done when: the menu is one Tab stop with the key map of question 6;
   "Skip to menu" is added; the `aside` wrapper becomes a `div`; single-key shortcuts can be switched off and show as
   `kbd` hints. Tests: each key, Tab in and out, type-ahead, skip links reach their targets, `aria-keyshortcuts` present,
   shortcuts silent in a field.
5. **B-261204-user-panel-v2.** Done when: the panel follows the order of question 4 with the access summary and the
   Help rows; `userPlacement="menu"` places it in the menu foot on desktop. Tests: order of sections, access
   disclosure, Help rows emit, placement per band, full width on a phone, Esc returns focus.
6. **B-261204-about-panel-v2.** Done when: `UiAboutPanel` and the dialog show the brand hero (logo plays once under 5 s,
   still under reduced motion), tagline and mission, the two detail levels and "Copy diagnostic info". Tests: basic vs
   full rows, reduced motion, replay only when animated, copy text content, axe, screenshot.
7. **B-261204-problem-report.** Done when: `buildProblemReport`, `UiProblemReport` with editable prefill, redaction,
   `submit` and the copy / `issueUrl` fallbacks, and the four entry points. Tests: prefill fields, query allow-list,
   redaction patterns, unticked fields left out, submit success and failure, the URL cut, no email unless given.
8. **B-261204-shell-v2-demo-and-release.** Done when: the demo's shell page shows every mode, side and band with a
   switcher; the screenshot matrix of question 7 is in the visual suite; the CHANGELOG has the Migration line; the
   release is cut. Tests: the visual and worst-case specs at 320/390/768/1280.

Adoption (filed in HQ as `area: review` items, after slice 8): HQ web, the client app, and one small item per other
app on v1.

No maintainer question: every default above is additive and keeps v1 behaviour until an app opts in. The one taste
call, the name "Report a problem", is a shell text an app can override.

## Sources

- Android Developers, window size classes (compact under 600, medium 600 to 839, expanded from 840):
  <https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes>
- SAP Fiori for Android, M3 navigation rail usage (collapsed and expanded rail, modal vs standard):
  <https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-rail/usage>
- Compose `WideNavigationRail` reference: <https://developer.android.com/reference/kotlin/androidx/compose/material3/WideNavigationRail.composable>
- Material 3 Expressive navigation changes (drawer replaced by the expanded rail):
  <https://9to5google.com/2025/05/14/material-3-expressive-navigation/>
- Badge dot vs count, cap: <https://acorn.firefox.com/latest/mobile/components/badges/android-fKCBlzbM>;
  <https://www.servicenow.com/docs/r/mobile/config-badge-counts-nav-bars.html>
- WAI-ARIA APG, landmark regions: <https://www.w3.org/WAI/ARIA/apg/practices/landmark-regions>; ARIA11:
  <https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11>
- WAI-ARIA APG, disclosure navigation: <https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/examples/disclosure-navigation>;
  Adrian Roselli on link disclosure navigation: <https://adrianroselli.com/2019/06/link-disclosure-widget-navigation.html>
- WAI-ARIA APG, treeview navigation (roving tabindex, current page as the tab stop):
  <https://www.w3.org/WAI/ARIA/apg/patterns/treeview/examples/treeview-navigation>
- WCAG 2.1.4 character key shortcuts: <https://www.w3.org/WAI/WCAG21/Understanding/character-key-shortcuts>
- NN/g, timing of exposing content on hover: <https://www.nngroup.com/articles/timing-exposing-content>
- GitLab collapsed sidebar on hover: <https://gitlab.com/gitlab-org/gitlab/-/work_items/378544>; a request to turn off
  hover expand: <https://feedback.clickup.com/feature-requests/p/disable-sidebar-hover-to-show-action>
- Carbon UI shell, rail side nav that expands on hover: <https://v9.carbondesignsystem.com/experimental/ui-shell/usage>
- Badge accessibility (count in the parent's name): <https://design.visa.com/components/badge/accessibility/>
- VS Code "Report Issue" with prefilled system info: <https://github.com/microsoft/vscode/wiki/Submitting-Bugs-and-Suggestions>
- GitHub new-issue query parameters: <https://docs.github.com/en/enterprise-server@2.20/github/managing-your-work-on-github/about-automation-for-issues-and-pull-requests-with-query-parameters>
- Redacting sensitive data in bug captures: <https://www.browserstack.com/docs/bug-capture/reports/sensitive-info>
- WCAG 2.2.2 pause, stop, hide (5 s): <https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide>; 2.3.3 and C39:
  <https://www.w3.org/WAI/WCAG21/Understanding/animation-from-interactions>, <https://www.w3.org/WAI/WCAG22/Techniques/css/C39>
