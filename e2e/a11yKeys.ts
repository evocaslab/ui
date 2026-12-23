// B-261205-a11y-registry-keys-walk: which `keyboard` note lines of demo/registry.ts have an assertion that the key does
// what the line says. Shared by the `e2e/a11y-keys*.spec.ts` files (the Playwright assertions) and `tests/a11yKeysTable.test.ts`
// (the guard that a new key-naming line cannot slip in without a decision).

/** A line names a key when it has one of these words (Enter, Space, Esc, arrows, Home/End, PageUp/Down, Ctrl/Cmd, a single key). */
export const NAMES_A_KEY =
  /\b(enter|space|esc|escape|arrow keys?|arrows?|up|down|left|right|home|end|pageup|pagedown|ctrl|cmd|shift|delete|f10)\b|`\[`|\b[jkx]\b|\s\/\s|\s\?\s|\+ \(/i;

/** How a line is covered: a Playwright test named `keys: <id>` in e2e/a11y-keys*.spec.ts, or a Vitest file that asserts it. */
export type Cover = { readonly e2e: string } | { readonly vitest: string };

/**
 * Covered lines, keyed `<slug>:<index of the line in the page's keyboard array>`. Add a line here in the same commit
 * as its assertion, and lower `UNCOVERED_LINES` in tests/a11yKeysTable.test.ts.
 */
export const COVERED: Readonly<Record<string, Cover>> = {
  "collapsible:0": { e2e: "Enter and Space toggle the trigger" },
  "tabs:0": { e2e: "arrows move and select, Home and End jump" },
  "quantity-field:0": { e2e: "Up and Down step the value" },
  "number-field:0": { e2e: "Up, Down, PageUp, Home and End step the number" },
  "multi-select-field:0": { e2e: "the multi-choice list opens, moves and toggles by keys" },
  "multi-select-field:1": { e2e: "Escape and Tab close the multi-choice list" },
  "field-rules:0": { e2e: "Enter submits a form with rules and focuses the first wrong field" },
  "banner:0": { e2e: "Enter dismisses" },
  "chart:0": { e2e: "Enter and Space toggle a legend button" },
  "action-buttons:0": { vitest: "tests/actionButtons.test.ts" },
  "action-buttons:1": { vitest: "tests/actionButtons.test.ts" },
  "chart:1": { vitest: "tests/uiChart.test.ts" },
  "change-password:0": { vitest: "tests/changePasswordForm.test.ts" },
  "help-hint:2": { vitest: "tests/helpHintMedia.test.ts" },
  "import-dialog:1": { vitest: "tests/importDialog.test.ts" },
  "page-help:1": { vitest: "tests/pageHelp.test.ts" },
  "slide-deck:0": { vitest: "tests/slideDeck.test.ts" },
  "slide-deck:1": { vitest: "tests/slideDeck.test.ts" },
  "slide-deck:2": { vitest: "tests/slideDeck.test.ts" },
  "hotkey-help:1": { vitest: "tests/hotkeyHelp.test.ts" },
  "link-chip:0": { vitest: "tests/linkChip.test.ts" },
  "chip-filter:0": { vitest: "tests/chipFilter.test.ts" },
  "chip-filter:1": { vitest: "tests/chipFilter.test.ts" },
  "sign-in-flow:0":{ vitest: "tests/signInFlow.test.ts" },
  "sign-in-flow:1": { vitest: "tests/signInFlow.test.ts" },
  "sign-in-flow:2": { vitest: "tests/signInFlow.test.ts" },
  "list-views:2": { e2e: "Enter saves a view's new name, Escape cancels it and then closes Manage views" },
  "list-toolbar-parts:2": { vitest: "tests/listToolbarCompact.test.ts" },
  "address-search:0": { vitest: "tests/addressSearch.test.ts" },
  "address-search:1": { vitest: "tests/addressSearch.test.ts" },
  "map-picker:0": { vitest: "tests/mapPicker.test.ts" },
  "map-picker:1": { vitest: "tests/mapPicker.test.ts" },
  "totp-replace:1": { vitest: "tests/totpReplaceDialog.test.ts" },
  "confirm:0": { e2e: "confirm: Enter takes the focused default, Esc and a click outside cancel" },
  "confirm:2": { e2e: "confirm: Enter does nothing until confirmValue matches" },
  "confirm:4": { e2e: "confirm: Enter in a field and Ctrl+Enter confirm, busy blocks Esc" },
  "form-dialogs:0": { e2e: "form dialog: Enter and Ctrl+Enter submit, invalid is dropped" },
  "form-dialogs:1": { e2e: "form dialog: Esc and Cancel close, edits ask first with Keep editing focused" },
  "unsaved-guard:0": { e2e: "unsaved guard: Keep editing is focused, Esc and a click outside keep the edit" },
  "unsaved-guard:1": { e2e: "unsaved guard: Esc asks first, Esc on the question closes only it" },
  "unsaved-guard:2": { e2e: "unsaved guard: Enter on a button activates it" },
  "locale:2": { e2e: "locale filter: typing narrows, arrows enter and leave the list, Enter picks, Escape closes" },
  "context-actions:0": { e2e: "context actions: menu key, Shift+F10 and the more button open the menu" },
  "context-actions:1": { e2e: "context actions: arrows, Home, End, Enter, Space, Escape and Tab in the menu" },
  "disclosure:0": { e2e: "disclosure:0 does what its note says" },
  "nav:0": { e2e: "nav:0 does what its note says" },
  "nav:1": { e2e: "nav:1 does what its note says" },
  "app-shell:1": { e2e: "app-shell:1 does what its note says" },
  "app-shell:2": { e2e: "app-shell:2 does what its note says" },
  "app-shell:3": { e2e: "app-shell:3 does what its note says" },
  "tab-bar:0": { e2e: "tab-bar:0 does what its note says" },
  "page-header:0": { e2e: "page-header:0 does what its note says" },
  "page-header:1": { e2e: "page-header:1 does what its note says" },
  "page-templates:0": { e2e: "page-templates:0 does what its note says" },
  "theme:0": { e2e: "theme:0 does what its note says" },
  "theme:1": { e2e: "theme:1 does what its note says" },
  "appearance-panel:1": { e2e: "Enter and Space open Advanced settings and Tab reaches its controls" },
  "theme-panel:0": { e2e:"theme-panel:0 does what its note says" },
  "theme-panel:1": { e2e: "theme-panel:1 does what its note says" },
  "locale:0": { e2e: "locale:0 does what its note says" },
  "locale:1": { e2e: "locale:1 does what its note says" },
  "start-page:0": { e2e: "start-page:0 does what its note says" },
  "start-page:1": { e2e: "start-page:1 does what its note says" },
  "pins:0": { e2e: "pins:0 does what its note says" },
  "pins:1": { e2e: "pins:1 does what its note says" },
  "pins:2": { e2e: "pins:2 does what its note says" },
  "brand:0": { e2e: "brand:0 does what its note says" },
  "user-menu:0": { e2e: "user-menu:0 does what its note says" },
  "user-menu:1": { e2e: "user-menu:1 does what its note says" },};
