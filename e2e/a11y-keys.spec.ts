// B-261205-a11y-registry-keys-walk: each key a page's registry `keyboard` note names does what the note says.
// The covered lines are listed in `e2e/a11yKeys.ts` (id = the `e2e` text there); tests/a11yKeysTable.test.ts checks
// that every id below has a test and every test has a line.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { idOf, open } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

test(`keys: ${idOf("collapsible:0")}`, async ({ page }) => {
  await open(page, "collapsible");
  const trigger = page.locator(".v-main").getByRole("button", { name: "Plain section" });
  await trigger.focus();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test(`keys: ${idOf("appearance-panel:1")}`, async ({ page }) => {
  await open(page, "appearance-panel");
  const trigger = page.locator(".v-main").getByRole("button", { name: "Advanced settings" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  for (const name of ["Reduce motion", "Use the app's right-click menus", "Simpler views for screen readers", "Show the quota meter"]) {
    await page.keyboard.press("Tab");
    await expect(page.getByRole("checkbox", { name })).toBeFocused();
  }
});

test(`keys: ${idOf("tabs:0")}`, async ({ page }) => {
  await open(page, "tabs");
  const tabs = page.getByRole("tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
});

test(`keys: ${idOf("quantity-field:0")}`, async ({ page }) => {
  await open(page, "quantity-field");
  const input = page.getByRole("textbox", { name: "Flour" }).first();
  await input.focus();
  await expect(input).toHaveValue("250");
  await page.keyboard.press("ArrowUp");
  await expect(input).toHaveValue("300");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(input).toHaveValue("200");
});

test(`keys: ${idOf("banner:0")}`, async ({ page }) => {
  await open(page, "banner");
  const banner = page.locator("[data-demo-state='dismissible']");
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: /dismiss/i }).focus();
  await page.keyboard.press("Enter");
  await expect(banner).toBeHidden();
});

test(`keys: ${idOf("chart:0")}`, async ({ page }) => {
  await open(page, "chart");
  const legend = page.locator(".ui-chart-root").first().getByTestId("chart-legend").first();
  await legend.focus();
  await page.keyboard.press("Enter");
  await expect(legend).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(legend).toHaveAttribute("aria-pressed", "true");
});

test(`keys: ${idOf("list-views:2")}`, async ({ page }) => {
  await open(page, "list-views");
  await page.locator("summary", { hasText: "Saved views" }).click();
  await page.getByRole("button", { name: "Manage views" }).press("Enter");
  const dialog = page.getByRole("dialog");
  // The dialog takes the focus once it has opened: a key pressed by a script before that is not a user's.
  await expect(page.locator(".v-overlay__content.ui-dialog")).toBeFocused();
  await dialog.getByRole("button", { name: "Rename view Open tasks" }).press("Enter");
  await expect(dialog.getByLabel("New name for Open tasks")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("button", { name: "Rename view Open tasks" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Still open");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Rename view Still open" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test(`keys: ${idOf("number-field:0")}`, async ({ page }) => {
  await open(page, "number-field");
  const guests = page.getByRole("spinbutton", { name: "Guests" });
  await guests.focus();
  await page.keyboard.press("ArrowUp");
  await expect(guests).toHaveValue("3");
  await page.keyboard.press("ArrowDown");
  await expect(guests).toHaveValue("2");
  await page.keyboard.press("PageUp");
  await expect(guests).toHaveValue("12");
  await page.keyboard.press("Home");
  await expect(guests).toHaveValue("1");
  await page.keyboard.press("End");
  await expect(guests).toHaveValue("12");
  await page.keyboard.press("Tab");
  await expect(page.locator(".ui-number").first().getByRole("button", { name: "Decrease" })).toBeFocused();
});

test(`keys: ${idOf("multi-select-field:0")}`, async ({ page }) => {
  await open(page, "multi-select-field");
  const box = page.getByRole("combobox", { name: "Allergens" });
  await box.focus();
  await page.keyboard.press("Enter");
  const list = page.getByRole("dialog", { name: "Allergens" });
  await expect(list.getByRole("checkbox", { name: "Gluten" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(list.getByRole("checkbox", { name: "Tree nuts" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(box).toContainText("Tree nuts");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await expect(list.getByRole("checkbox", { name: "Milk" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(list).toBeHidden();
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(list.getByRole("checkbox", { name: "Tree nuts" })).toBeFocused();
});

test(`keys: ${idOf("multi-select-field:1")}`, async ({ page }) => {
  await open(page, "multi-select-field");
  const box = page.getByRole("combobox", { name: "Allergens" });
  await box.focus();
  await page.keyboard.press("ArrowDown");
  const list = page.getByRole("dialog", { name: "Allergens" });
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // Past the last checkbox the focus leaves the field.
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await expect(list).toBeHidden();
});

test(`keys: ${idOf("field-rules:0")}`, async ({ page }) => {
  await open(page, "field-rules");
  const form = page.locator('[data-demo-state="field-rules-form"]');
  const name = form.getByRole("textbox", { name: "Name" });
  const guests = form.getByRole("spinbutton", { name: "Guests" });
  await guests.fill("2");
  await guests.press("Enter");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(form.locator('p[role="status"]')).toHaveText("Fix the marked fields");
});

// ---- dialogs: confirm ----

/** The page's Vuetify example only: the native `<dialog>` example below it repeats the status line. */
function confirmExample(page: Page): Locator {
  return page.getByRole("region", { name: "Example ConfirmExample.vue" });
}

test(`keys: ${idOf("confirm:0")}`, async ({ page }) => {
  await open(page, "confirm");
  const main = confirmExample(page);
  const status = main.locator("p[aria-live=polite]");
  // Destructive: Cancel is the focused default, so Enter keeps the report.
  const del = main.getByRole("button", { name: /^Delete \(Cancel/ });
  await del.click();
  const dialog = page.getByRole("dialog", { name: "Delete report?" });
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Kept.");
  await expect(dialog).toBeHidden();
  // Not destructive: Confirm is the focused default.
  const publish = main.getByRole("button", { name: /^Publish \(Confirm/ });
  await publish.click();
  const question = page.getByRole("dialog", { name: "Publish the weekly deck?" });
  await expect(question.getByRole("button", { name: "Publish" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(status).toHaveText("Published.");
  // The closing dialog must be gone, or the next one is not the one being asserted.
  await expect(question).toBeHidden();
  // Esc cancels, and focus returns to the opener.
  await publish.click();
  await expect(question.getByRole("button", { name: "Publish" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(status).toHaveText("Not published.");
  await expect(publish).toBeFocused();
  // A click outside cancels too.
  await del.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(2, 2);
  await expect(status).toHaveText("Kept.");
  await expect(dialog).toBeHidden();
});

test(`keys: ${idOf("confirm:2")}`, async ({ page }) => {
  await open(page, "confirm");
  const main = confirmExample(page);
  await main.getByRole("button", { name: "Type the name to confirm" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete account?" });
  const confirmButton = dialog.getByRole("button", { name: /^Delete/ });
  await expect(confirmButton).toBeDisabled();
  // Enter does nothing while the typed text differs.
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await expect(main.locator("p[aria-live=polite]")).toHaveText("No question asked yet.");
});

test(`keys: ${idOf("confirm:4")}`, async ({ page }) => {
  await open(page, "confirm");
  const main = confirmExample(page);
  const status = main.locator("p[aria-live=polite]");
  await main.getByRole("button", { name: "With fields, busy and error" }).click();
  const dialog = page.getByRole("dialog", { name: "Reject request?" });
  const reason = dialog.getByLabel("Reason");
  await reason.focus();
  // Enter in a field confirms: the busy state starts, and Esc does not close the dialog meanwhile.
  await page.keyboard.press("Enter");
  await expect(dialog.locator("form[aria-busy=true]")).toBeVisible();
  await expect(dialog.getByRole("alert")).toHaveText(/reason is required/i);
  // Ctrl+Enter confirms from anywhere, with the focus on the Cancel button.
  await reason.fill("Out of scope");
  await dialog.getByRole("button", { name: "Cancel" }).focus();
  await page.keyboard.press("Control+Enter");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(status).toHaveText("Rejected: Out of scope.");
  await expect(dialog).toBeHidden();
});

// ---- dialogs: form dialogs and the unsaved guard ----

test(`keys: ${idOf("form-dialogs:0")}`, async ({ page }) => {
  await open(page, "form-dialogs");
  const edit = page.locator(".v-main").getByRole("button", { name: "Edit (form dialog)" });
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  const name = dialog.getByLabel("Name");
  const email = dialog.getByLabel("Email");
  // Enter in a single-line field submits (the pretend save closes the dialog).
  await edit.click();
  await expect(name).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  // Ctrl+Enter submits from another field.
  await edit.click();
  await email.focus();
  await page.keyboard.press("Control+Enter");
  await expect(dialog).toBeHidden();
  // An invalid form drops the submit.
  await edit.click();
  await name.fill("");
  await page.keyboard.press("Enter");
  await email.focus();
  await page.keyboard.press("Control+Enter");
  await expect(dialog).toBeVisible();
  await expect(name).toHaveValue("");
});

test(`keys: ${idOf("form-dialogs:1")}`, async ({ page }) => {
  await open(page, "form-dialogs");
  const edit = page.locator(".v-main").getByRole("button", { name: "Edit (form dialog)" });
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  // Untouched: Esc and Cancel close at once.
  await edit.click();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await edit.click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  // With an edit, Esc asks first and Keep editing is focused.
  await edit.click();
  await dialog.getByLabel("Name").fill("Grace");
  await page.keyboard.press("Escape");
  const question = page.getByRole("dialog", { name: "Discard unsaved changes?" });
  const keep = page.getByRole("button", { name: "Keep editing" });
  await expect(keep).toBeFocused();
  await expect(question).toBeVisible();
  await expect(dialog).toBeVisible();
});

test(`keys: ${idOf("unsaved-guard:0")}`, async ({ page }) => {
  await open(page, "unsaved-guard");
  const edit = page.locator(".v-main").getByRole("button", { name: "Edit profile" });
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  const keep = page.getByRole("button", { name: "Keep editing" });
  await edit.click();
  await dialog.getByLabel("Name").fill("Grace");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(keep).toBeFocused();
  // Esc means Keep editing: only the question closes.
  await page.keyboard.press("Escape");
  await expect(keep).toBeHidden();
  await expect(dialog).toBeVisible();
  // A click outside discards nothing either: the form and its edit stay.
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(keep).toBeFocused();
  await page.mouse.click(2, 2);
  await expect(dialog).toBeVisible();
  await expect(dialog.getByLabel("Name")).toHaveValue("Grace");
});

test(`keys: ${idOf("unsaved-guard:1")}`, async ({ page }) => {
  await open(page, "unsaved-guard");
  const edit = page.locator(".v-main").getByRole("button", { name: "Edit profile" });
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  const keep = page.getByRole("button", { name: "Keep editing" });
  await edit.click();
  await dialog.getByLabel("Name").fill("Grace");
  // Esc in the guarded dialog asks first.
  await page.keyboard.press("Escape");
  await expect(keep).toBeVisible();
  await expect(dialog).toBeVisible();
  // Esc on the question closes only the question.
  await page.keyboard.press("Escape");
  await expect(keep).toBeHidden();
  await expect(dialog).toBeVisible();
});

test(`keys: ${idOf("unsaved-guard:2")}`, async ({ page }) => {
  await open(page, "unsaved-guard");
  const edit = page.locator(".v-main").getByRole("button", { name: "Edit profile" });
  const dialog = page.getByRole("dialog", { name: "Edit profile" });
  await edit.click();
  await dialog.getByLabel("Name").fill("Grace");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  const keep = page.getByRole("button", { name: "Keep editing" });
  await expect(keep).toBeFocused();
  // Enter activates the focused button: Keep editing closes the question.
  await page.keyboard.press("Enter");
  await expect(keep).toBeHidden();
  // Enter on the Save button activates it and closes the dialog.
  await dialog.getByRole("button", { name: "Save" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
});

// ---- menus: the language filter ----

test(`keys: ${idOf("locale:2")}`, async ({ page }) => {
  await open(page, "locale");
  const button = page.locator(".v-main").getByRole("button", { name: /Language: / }).last();
  const menu = page.getByRole("menu");
  const filter = page.locator(".ui-choice__search");
  const items = menu.getByRole("menuitemradio");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(filter).toBeFocused();
  // Typing narrows by name or code, ArrowDown enters the list, ArrowUp on the first item returns.
  await page.keyboard.type("pl");
  await expect(items.filter({ hasText: "Language pl" })).toHaveCount(1);
  await expect(items.filter({ hasText: "Language nl" })).toHaveCount(0);
  await page.keyboard.press("ArrowDown");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(filter).toBeFocused();
  // A letter typed on an item goes to the field.
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("x");
  await expect(filter).toBeFocused();
  await expect(filter).toHaveValue("plx");
  await page.keyboard.press("Backspace");
  // Enter picks the first match, the button follows.
  await page.keyboard.press("Enter");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName(/pl/);
  // Escape closes and returns focus.
  await page.keyboard.press("Enter");
  await expect(filter).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(button).toBeFocused();
});

// ---- menus: context actions ----

test(`keys: ${idOf("context-actions:0")}`, async ({ page }) => {
  await open(page, "context-actions");
  const menu = page.getByRole("menu", { name: "Card actions" });
  const host = page.locator(".v-main .ui-ctx[tabindex]").first();
  await host.focus();
  await page.keyboard.press("ContextMenu");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await host.focus();
  await page.keyboard.press("Shift+F10");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  const more = page.locator(".v-main").getByRole("button", { name: /more|actions/i }).first();
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await page.keyboard.press("Space");
  await expect(menu).toBeVisible();
});

test(`keys: ${idOf("context-actions:1")}`, async ({ page }) => {
  await open(page, "context-actions");
  const main = page.locator(".v-main");
  const menu = page.getByRole("menu", { name: "Card actions" });
  const items = menu.getByRole("menuitem");
  const more = main.getByRole("button", { name: /more|actions/i }).first();
  await more.focus();
  await page.keyboard.press("Enter");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  // The disabled Archive is skipped.
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(3)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(items.nth(3)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(items.nth(3)).toBeFocused();
  // Enter runs the item; Space does the same.
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(main.getByText("Last action: Copy link")).toBeVisible();
  await expect(menu).toBeHidden();
  await more.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Space");
  await expect(main.getByText("Last action: Open")).toBeVisible();
  // Escape closes and returns focus; Tab closes and focus does not leave into the page behind.
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(more).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(menu).toBeHidden();
});
