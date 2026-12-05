# A11y audit of every demo page

Run by `e2e/a11y-audit.spec.ts` (Playwright, real browser; `pnpm exec playwright test e2e/a11y-audit.spec.ts`, about
3 minutes on 4 workers). Audited 2026-12-05 against the demo at the commit that adds this file. The spec is part of the
gate, so a page that regresses fails it.

## What is checked

- **Axe, every rule, contrast included, light and dark, in every reachable state.** Each page is read as it opens; then
  every button of its live examples is pressed in turn (up to 14 per page: open dialog, menu, palette, error, busy,
  saved, undo...), axe runs after each press and an overlay is closed again with Escape. The registry does not list
  states as data, so the example buttons are the list of states.
- **Keyboard walk, light.** From the page heading, Tab reaches every enabled button, link, input, select and textarea of
  the live examples (radios and the items of a roving group such as tabs, listbox, grid, menu or toolbar are one stop
  and are left to their arrow keys; a closed `<details>` is skipped); each stop shows a focus indicator (its own
  outline or ring, or the one on the box around it); every example button that opens an overlay on Enter closes it
  with Escape and focus returns to that button.
- **Keys named by the registry notes**, for the pages whose control the note describes: `collapsible` (Enter and Space
  toggle, focus stays), `accordion` (opening one closes the other), `quantity-field` (Up and Down step the value).
  The other notes are covered by the component specs listed in `e2e/` (for example `e2e/quantity-field.spec.ts`,
  `e2e/context-actions.spec.ts`, `e2e/native-dialog.spec.ts`) and by the Vitest keyboard tests.

## Result

Every one of the 75 pages passes axe in light and dark in its first state and in every state the examples can reach,
and passes the keyboard walk, except the findings below.

| Finding | Where | Result |
| --- | --- | --- |
| Danger item of the context menu had a text contrast below 4.5:1 in dark (the `#b3261e` fallback on a dark menu) | `context-actions`, `UiContextMenu` | Fixed: the fallback follows the colour scheme (`light-dark(#b3261e, #ffb4ab)`) in `src/contextActions.css`; the audit's dark run fails on the old CSS. |
| Two Tab stops per row make the paging controls after a 1000-row table about 2000 stops away | `list-table`, `UiListView` | Filed: [B-261205-list-long-table-tab-stops](backlog/B-261205-list-long-table-tab-stops.md); the spec lets the paging controls of that page go unreached until it is fixed. |
| `region` on a Vuetify tooltip (the tooltip overlay sits outside every landmark) | every page with a tooltip | Not a component finding: a page-level rule on Vuetify's overlay container, filtered in the spec with its reason. |
| `landmark-unique`: several settings examples on one page each have an "On this page" nav | `page-templates` | Demo only (an app has one settings page); filtered in the spec with its reason. |

## Pages

`list-table` renders 1000 rows, so axe is slow there (over 60 s for 14 states on the CI runner); its states are capped at 4
(`HEAVY_PAGE_TRIGGERS` in the spec).

All pages pass except where the table above names one (`context-actions` fixed, `list-table` filed). The notes are the
registry's; the spec derives the pages from `demo/registry.ts`, so a new page is audited without editing the spec.

| Group | Pages (slug) |
| --- | --- |
| Layout | collapsible, accordion, disclosure |
| App shell | nav, app-shell, tab-bar, page-header, page-templates, theme, locale, tabs, start-page, pins, brand, version, choice-storage, desktop-app, user-menu, shell-text |
| Forms and inputs | form-fields, quantity-field, select-field, file-input, new-password, date-color-fields, plural-quantity, form-guard |
| Dialogs | confirm, dialogs, unsaved-guard, modal-stack, form-dialogs, busy-scroll-dialog, command-palette, context-actions (fixed) |
| Feedback | route-announcer, toasts, error-pages, banner, error-snack, problem-report, copy-time, external-link, tooltip, help-hint, screen-guide, activity, refresh |
| Lists and data | paging, url-state, list-engine, list-toolbar-parts, list-layouts, list-views, list-client-rows, list-export, list-table (filed), list-performance, list-group-edit, list-text, list-helpers, loading, load-pager, selection, audit-log |
| Dashboards | list-dashboard, dashboard-parts, chart-frame, zoom-box, quadrant-board |
| Helpers | credentials, second-factor, recovery-codes, totp-setup |

(The groups above are indicative; the authoritative grouping is `GROUPS` in `demo/registry.ts`.)
