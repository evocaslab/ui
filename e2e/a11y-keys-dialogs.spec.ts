// B-261205-a11y-registry-keys-walk: the dialog, palette and report pages' registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** Tab once: the next stop of the tab order is `target`. */
async function next(page: Page, target: Locator): Promise<void> {
  await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

/** The focus is somewhere inside `box`. */
async function holdsFocus(box: Locator): Promise<void> {
  await expect.poll(() => box.evaluate((node) => node.contains(document.activeElement))).toBe(true);
}

test(`keys: ${idOf("form-guard:0")}`, async ({ page }) => {
  await open(page, "form-guard");
  const main = example(page, "FormGuardExample");
  const name = main.getByRole("textbox", { name: "Name" });
  await name.fill("Grace");
  await main.getByRole("link", { name: "Leave this page" }).press("Enter");
  const question = page.getByRole("dialog");
  await expect(question.getByRole("button", { name: "Keep editing" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(question).toBeHidden();
  await expect(page).toHaveURL(/form-guard/);
  await expect(name).toHaveValue("Grace");
});

test(`keys: ${idOf("command-palette:0")}`, async ({ page }) => {
  await open(page, "command-palette");
  const main = example(page, "CommandPaletteExample");
  const dialog = page.getByRole("dialog");
  const input = dialog.getByRole("combobox");
  const options = dialog.getByRole("option");
  const active = async (option: Locator): Promise<void> => {
    await expect(option).toHaveAttribute("aria-selected", "true");
  };
  // Ctrl here; Cmd is the same binding on macOS (mod).
  for (const key of ["Control+k", "/"]) {
    await main.getByRole("button", { name: "Open palette" }).focus();
    await page.keyboard.press(key);
    await expect(input).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  }
  // "/" is typed in a field, it opens nothing.
  const field = main.getByRole("textbox", { name: "Try typing a / or ? here" });
  await field.focus();
  await page.keyboard.press("/");
  await expect(field).toHaveValue("/");
  await expect(dialog).toBeHidden();
  await main.getByRole("button", { name: "Open palette" }).press("Control+k");
  await expect(input).toBeFocused();
  // Opened from the keyboard, so no dialog motion (DESIGN.md, "Motion").
  for (const part of [".v-overlay__content", ".v-overlay__scrim"]) {
    await expect(page.locator(`[data-dialog="palette"] ${part}`)).toHaveCSS("transition-duration", "0s");
  }
  await active(options.first());
  await page.keyboard.press("ArrowDown");
  await active(options.nth(1));
  await page.keyboard.press("ArrowUp");
  await active(options.first());
  await page.keyboard.press("End");
  await active(options.last());
  await page.keyboard.press("Home");
  await active(options.first());
  await input.pressSequentially("stg");
  await expect(options.first()).toContainText("Settings");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(main.getByText("go to /settings", { exact: true })).toBeVisible();
});

test(`keys: ${idOf("command-palette:1")}`, async ({ page }) => {
  await open(page, "command-palette");
  const main = example(page, "CommandPaletteExample");
  const help = page.getByRole("dialog");
  const field = main.getByRole("textbox", { name: "Try typing a / or ? here" });
  await field.focus();
  await page.keyboard.press("?");
  await expect(field).toHaveValue("?");
  await expect(help).toBeHidden();
  await main.getByRole("button", { name: "Shortcuts" }).focus();
  await page.keyboard.press("?");
  await expect(help).toBeVisible();
  await expect(help).toContainText("Show keyboard shortcuts");
});

test(`keys: ${idOf("dialogs:0")}`, async ({ page }) => {
  await open(page, "dialogs");
  const opener = example(page, "DialogExample").getByRole("button", { name: "Basic" });
  const dialog = page.getByRole("dialog");
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await holdsFocus(dialog);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test(`keys: ${idOf("busy-scroll-dialog:0")}`, async ({ page }) => {
  await open(page, "busy-scroll-dialog");
  const main = example(page, "NativeDialogExample");
  const opener = main.getByRole("button", { name: "Open the native dialog" });
  const dialog = page.getByRole("dialog", { name: "Native dialog" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(dialog).toBeVisible();
  await holdsFocus(dialog);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

/** Open the report dialog from its button by keys. */
async function openReport(page: Page): Promise<{ opener: Locator; dialog: Locator; happened: Locator }> {
  const opener = example(page, "ProblemReportExample").getByRole("button", { name: "Report a problem" });
  const dialog = page.getByRole("dialog");
  const happened = dialog.getByTestId("problem-happened").locator("textarea:not([readonly])");
  await opener.focus();
  await page.keyboard.press("Enter");
  await expect(happened).toBeFocused();
  return { opener, dialog, happened };
}

test(`keys: ${idOf("problem-report:0")}`, async ({ page }) => {
  await open(page, "problem-report");
  const { dialog } = await openReport(page);
  await next(page, dialog.getByTestId("problem-expected").locator("textarea:not([readonly])"));
  const summary = dialog.locator("summary");
  const details = dialog.locator("details");
  await next(page, summary);
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(details).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  const boxes = details.getByRole("checkbox");
  const count = await boxes.count();
  expect(count).toBeGreaterThan(1);
  for (let index = 0; index < count; index += 1) {
    const box = boxes.nth(index);
    await next(page, box);
    const before = await box.isChecked();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked({ checked: !before });
  }
  await next(page, dialog.getByTestId("problem-copy"));
  await next(page, dialog.getByTestId("problem-close"));
  await next(page, dialog.getByTestId("problem-send"));
});

test(`keys: ${idOf("problem-report:1")}`, async ({ page }) => {
  await page.clock.install();
  await open(page, "problem-report");
  const { opener, dialog, happened } = await openReport(page);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await openReport(page);
  await happened.fill("It broke");
  // The demo's send waits on a timer: with the clock stopped it stays "sending".
  await page.clock.pauseAt(Date.now() + 60_000);
  await dialog.getByTestId("problem-send").press("Enter");
  await expect(dialog.getByTestId("problem-close")).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.clock.runFor(100);
  await expect(dialog).toBeVisible();
  await page.clock.runFor(2000);
  await expect(dialog.getByTestId("problem-sent")).toBeVisible();
});

test(`keys: ${idOf("problem-report:2")}`, async ({ page }) => {
  await open(page, "problem-report");
  const main = example(page, "ProblemReportExample");
  const report = page.getByRole("dialog");
  await main.getByRole("button", { name: "Cause an error" }).focus();
  await page.keyboard.press("Alt+Shift+R");
  await expect(report.getByTestId("problem-report")).toBeVisible();
  await expect(report.getByTestId("problem-happened").locator("textarea:not([readonly])")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(report).toBeHidden();
  // UiErrorSnack reportable: its Report button opens the dialog with that error.
  await main.getByRole("button", { name: "Cause an error" }).press("Enter");
  const fromSnack = page.locator(".ui-snack__report");
  await tabTo(page, fromSnack);
  await page.keyboard.press("Enter");
  await expect(report.getByTestId("problem-report")).toBeVisible();
  await expect(report).toContainText("The order could not be saved.");
});

test(`keys: ${idOf("modal-stack:0")}`, async ({ page }) => {
  await open(page, "modal-stack");
  const opener = example(page, "ModalStackExample").getByRole("button", { name: "Open the outer dialog" });
  const outer = page.getByRole("dialog", { name: "Outer dialog" });
  const inner = page.getByRole("dialog", { name: "Inner dialog" });
  const handMade = page.getByRole("dialog", { name: "Hand-made modal" });
  await opener.focus();
  await page.keyboard.press("Enter");
  // Both dialogs are persistent: Esc still closes the top one only.
  const openInner = outer.getByRole("button", { name: "Open the inner dialog" });
  await tabTo(page, openInner);
  await page.keyboard.press("Enter");
  await expect(inner).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(inner).toBeHidden();
  await expect(outer).toBeVisible();
  await expect(openInner).toBeFocused();
  // The hand-made modal over it: live, takes the focus, and Esc closes it alone.
  const openHandMade = outer.getByRole("button", { name: "Open a hand-made modal" });
  await tabTo(page, openHandMade);
  await page.keyboard.press("Enter");
  await expect(handMade).toBeFocused();
  await expect(handMade).not.toHaveAttribute("inert");
  await page.keyboard.press("Tab");
  await expect(handMade.getByRole("button", { name: "Close" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(handMade).toBeHidden();
  await expect(outer).toBeVisible();
  await expect(openHandMade).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(outer).toBeHidden();
  await expect(opener).toBeFocused();
});

test(`keys: ${idOf("toasts:1")}`, async ({ page }) => {
  await open(page, "toasts");
  const button = example(page, "ToastsExample").getByRole("button", { name: "Notifications" });
  const panel = example(page, "ToastsExample").getByRole("group", { name: "Notifications" });
  for (const key of ["Enter", "Space"]) {
    await button.focus();
    await page.keyboard.press(key);
    await expect(panel).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
    await expect(button).toBeFocused();
  }
});
