# Accessibility audit of the demo pages

Run by `e2e/a11y-audit.spec.ts` (B-261129-a11y-audit-all-components, 2026-12-05) on every page of `demo/registry.ts`
(77 pages), on top of `e2e/axe.spec.ts` (first state, light and dark) and the Vitest axe checks.

## What is checked

- **Opened states, light and dark:** on each page the spec presses every button of the example area (at most 14) with the
  keyboard. When a dialog, alert dialog, menu or listbox opens, axe runs on the whole document with every rule on
  (contrast included) except the ones listed under "Rule exceptions". Then Escape must close the overlay and focus must
  return to the button that opened it.
- **Keyboard walk, per page:** Tab from the top of the page; every focus stop must be sized and show a ring (on the
  control or on its wrapper up to three levels up), and every visible, enabled, tabbable control of the example area must
  be reached before focus leaves.

## Result

All 77 pages pass both checks, in light and dark, after the fixes below.

| Finding | Where | Result |
| --- | --- | --- |
| Danger menu item text was too faint on a dark surface (the fallback red `#b3261e`) | `UiContextMenu`, page `context-actions` | Fixed: fallback is `light-dark(#b3261e, #ffb4ab)` in `src/contextActions.css` |
| A field in a content-sized flex row collapsed its input to 0 px wide | `UiQuantityField`, any `.ui-field`, page `quantity-field` | Fixed: `.ui-field` has `min-inline-size: min(8rem, 100%)`; the demo row also sets `flex: 1` |
| With the About dialog open, the page behind it is still a landmark tree (`landmark-no-duplicate-banner`, `landmark-unique`) | `UiAboutDialog`, page `form-dialogs` | Filed: `B-261205-a11y-about-dialog-landmarks` |

## Rule exceptions and limits

- `region` is off for opened states: a tooltip or menu portal sits outside the landmarks by design (the Vitest runs turn
  it off too).
- `landmark-no-duplicate-banner` and `landmark-unique` are off for opened states until
  `B-261205-a11y-about-dialog-landmarks` lands.
- `list-table` has hundreds of row buttons; its Tab walk stops at 600 presses, so the "every control is reached" part is
  not asserted there (the focus rings still are).
- Partly automated: that each key named in a page's registry `keyboard` note does what it says. The walk proves Tab
  order, visible focus, and Escape with focus return; `e2e/a11y-keys.spec.ts` asserts the keys of the lines listed in
  `e2e/a11yKeys.ts` (collapsible, tabs, quantity-field, banner so far), and `tests/a11yKeysTable.test.ts` fails when
  that table names a line that is gone or the count of key-naming lines without an assertion (110) grows. The rest is
  tracked in `B-261205-a11y-registry-keys-walk`.
- Error and busy states are reached only where a page's buttons open them as an overlay; a page that shows them inline is
  covered by the first-state run of `e2e/axe.spec.ts`.

## Pages

Every page below passes: collapsible, accordion, disclosure, route-announcer, paging, url-state, list-engine,
list-toolbar-parts, list-layouts, list-views, list-client-rows, list-export, list-table, list-performance,
list-group-edit, list-dashboard, list-text, loading, nav, app-shell, tab-bar, page-header, page-templates, theme,
locale, tabs, start-page, pins, brand, version, choice-storage, desktop-app, user-menu, form-fields, command-palette,
confirm, toasts, activity, error-pages, copy-time, external-link, tooltip, help-hint, screen-guide, quantity-field
(fixed), select-field, banner, stale-tab-notice, file-input, credentials, second-factor, recovery-codes,
security-panel, refresh, dashboard-parts, chart-frame, zoom-box, quadrant-board, new-password, error-snack,
problem-report, totp-setup, date-color-fields, selection, load-pager, shell-text, dialogs, unsaved-guard, form-guard,
modal-stack, list-helpers, context-actions (fixed), plural-quantity, form-dialogs (finding filed), busy-scroll-dialog,
audit-log.
