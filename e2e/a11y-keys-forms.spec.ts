// B-261205-a11y-registry-keys-walk: the form pages' registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** Tab once: the next stop of the tab order is `target`. */
async function next(page: Page, target: Locator): Promise<void> {
  await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

test(`keys: ${idOf("form-fields:0")}`, async ({ page }) => {
  await open(page, "form-fields");
  const main = example(page, "FormFieldsExample");
  const input = main.locator('input[name="password"]');
  const reveal = input.locator("xpath=ancestor::*[.//button][1]").getByRole("button");
  await main.locator('input[name="org"]').focus();
  await tabTo(page, input);
  await next(page, reveal);
  await expect(input).toHaveAttribute("type", "password");
  await page.keyboard.press("Space");
  await expect(input).toHaveAttribute("type", "text");
  await page.keyboard.press("Enter");
  await expect(input).toHaveAttribute("type", "password");
});

test(`keys: ${idOf("form-fields:1")}`, async ({ page }) => {
  await open(page, "form-fields");
  const main = example(page, "FormFieldsExample");
  await main.locator('input[name="username"]').fill("alex");
  const input = main.locator('input[name="password"]');
  await input.fill("secret-value");
  await input.press("Tab");
  await page.keyboard.press("Enter");
  await expect(input).toHaveAttribute("type", "text");
  await input.focus();
  await page.keyboard.press("Enter");
  await expect(main.getByRole("status").filter({ hasText: "Submitted 12 characters" })).toBeVisible();
  await expect(input).toHaveAttribute("type", "password");
});

test(`keys: ${idOf("select-field:0")}`, async ({ page }) => {
  await open(page, "select-field");
  const select = example(page, "SelectFieldExample").getByRole("combobox", { name: "Unit" });
  await select.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, select);
  const isOpen = (): Promise<boolean> => select.evaluate((node) => node.matches(":open"));
  for (const key of ["Alt+ArrowDown", "Space"]) {
    expect(await isOpen()).toBe(false);
    await page.keyboard.press(key);
    await expect.poll(isOpen).toBe(true);
    await page.keyboard.press("Escape");
    await expect.poll(isOpen).toBe(false);
  }
  await page.keyboard.press("ArrowDown");
  await expect(select).toHaveValue("g");
  await page.keyboard.press("ArrowDown");
  await expect(select).toHaveValue("ml");
  await page.keyboard.press("ArrowUp");
  await expect(select).toHaveValue("g");
  await page.keyboard.press("p");
  await expect(select).toHaveValue("pcs");
});

test(`keys: ${idOf("combobox-field:0")}`, async ({ page }) => {
  await open(page, "combobox-field");
  const field = example(page, "ComboboxFieldExample").getByRole("combobox", { name: "Country", exact: true });
  await field.focus();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await expect(field).not.toHaveAttribute("aria-activedescendant", /./);
  await page.keyboard.type("lan");
  await expect(page.getByRole("option")).toHaveText(["Finland", "Iceland (not served)", "Poland"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("Poland");
  await expect(field).toHaveAttribute("aria-expanded", "false");
});

test(`keys: ${idOf("combobox-field:1")}`, async ({ page }) => {
  await open(page, "combobox-field");
  const field = example(page, "ComboboxFieldExample").getByRole("combobox", { name: "Country (filled variant)" });
  await field.focus();
  await page.keyboard.press("ArrowDown");
  await expect(field).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Escape");
  await expect(field).toHaveAttribute("aria-expanded", "false");
  await expect(field).toHaveValue("Ukraine");
  await page.keyboard.press("Escape");
  await expect(field).toHaveValue("");
  await page.keyboard.press("Tab");
  await expect(field).not.toBeFocused();
});

test(`keys: ${idOf("combobox-field:2")}`, async ({ page }) => {
  await open(page, "combobox-field");
  const main = example(page, "ComboboxSearchExample");
  const field = main.getByRole("combobox", { name: "Owner" });
  await expect(field).toHaveValue("Bohdan Kovalenko");
  await field.focus();
  await next(page, main.getByRole("button", { name: "Clear Owner" }));
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  const retry = page.getByRole("button", { name: "Try again" });
  await page.keyboard.type("fail");
  await expect(retry).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(retry).toBeVisible();
  await tabTo(page, retry);
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await field.fill("nov");
  await expect(page.getByRole("option")).toHaveText(["Ada Novak", "Emma Novotna"]);
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(field).toHaveValue("Emma Novotna");
});

test(`keys: ${idOf("file-input:0")}`, async ({ page }) => {
  await page.clock.install();
  await open(page, "file-input");
  const files = example(page, "FileInputExample").locator(".ui-files").first();
  const choose = files.getByRole("button", { name: "Choose files" });
  // One listener for both keys, added before the walk: chooser interception is not switched on next to a key press.
  let choosers = 0;
  page.on("filechooser", () => {
    choosers += 1;
  });
  await choose.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, choose);
  for (const [index, key] of ["Enter", "Space"].entries()) {
    await page.keyboard.press(key);
    await expect.poll(() => choosers, { message: `${key} opens the file picker` }).toBe(index + 1);
  }
  // The pretend upload runs on a timer: stop the clock so it stays "uploading".
  await page.clock.pauseAt(Date.now() + 60_000);
  await files.locator('input[type="file"]').setInputFiles([
    { name: "will-fail.pdf", mimeType: "application/pdf", buffer: Buffer.from("x") },
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("x") },
  ]);
  await choose.focus();
  await tabTo(page, files.getByRole("button", { name: /^Dismiss/ }));
  await tabTo(page, files.getByRole("button", { name: /^Cancel/ }));
  await page.clock.runFor(5000);
  await choose.focus();
  await tabTo(page, files.getByRole("button", { name: /^Retry/ }));
  await tabTo(page, files.getByRole("button", { name: /^Remove/ }));
});

test(`keys: ${idOf("file-input:1")}`, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "file-input");
  const files = example(page, "FileInputExample").locator(".ui-files").first();
  await page.evaluate(async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 2;
    canvas.height = 2;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/png"));
    if (blob === null) throw new Error("no image");
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
  });
  const items = files.getByRole("listitem");
  await expect(items).toHaveCount(0);
  await files.getByRole("button", { name: "Choose files" }).focus();
  await page.keyboard.press("Control+v");
  await expect(items).toHaveCount(1);
  // Page-wide: with the focus outside the component.
  await page.locator("#main-content").focus();
  await page.keyboard.press("Control+v");
  await expect(items).toHaveCount(2);
  // But not from a text field.
  await page.getByRole("searchbox", { name: "Filter components" }).focus();
  await page.keyboard.press("Control+v");
  await files.getByRole("button", { name: "Choose files" }).focus();
  await page.keyboard.press("Control+v");
  await expect(items).toHaveCount(3);
});

test(`keys: ${idOf("date-color-fields:0")}`, async ({ page }) => {
  await open(page, "date-color-fields");
  const day = example(page, "DateColorFieldsExample").getByLabel("Day", { exact: true }).first();
  await day.focus();
  await expect(day).toHaveValue("2026-09-28");
  // Three segments, in the browser's locale order (month, day, year here); Tab moves between them inside one input.
  await page.keyboard.press("ArrowUp");
  await expect(day).toHaveValue("2026-10-28");
  await page.keyboard.press("Tab");
  await expect(day).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(day).toHaveValue("2026-10-27");
});

test(`keys: ${idOf("date-color-fields:1")}`, async ({ page }) => {
  await open(page, "date-color-fields");
  const main = example(page, "DateColorFieldsExample");
  const input = main.getByLabel("Day, with a calendar", { exact: true });
  const opener = main.getByRole("button", { name: "Choose a date" }).first();
  const dialog = page.getByRole("dialog", { name: "Choose a date" });
  const focused = dialog.locator("td:focus");
  const on = async (key: string, day: string): Promise<void> => {
    await page.keyboard.press(key);
    await expect(focused).toHaveAttribute("data-day", day);
  };
  await opener.focus();
  await page.keyboard.press("Space");
  await expect(focused).toHaveAttribute("data-day", "2026-09-28");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(focused).toHaveAttribute("data-day", "2026-09-28");
  await on("ArrowLeft", "2026-09-27");
  await on("ArrowRight", "2026-09-28");
  await on("ArrowUp", "2026-09-21");
  await on("ArrowDown", "2026-09-28");
  await on("PageUp", "2026-08-28");
  await on("PageDown", "2026-09-28");
  // The year moves are held to the field's 2026 limits.
  await on("Shift+PageUp", "2026-01-01");
  await on("Shift+PageDown", "2026-12-31");
  await on("PageUp", "2026-11-30");
  // en-GB weeks start on Monday.
  await on("Home", "2026-11-30");
  await on("End", "2026-12-06");
  // Tab cycles the month buttons, the grid and Close.
  const previous = dialog.getByRole("button", { name: "Previous month" });
  const following = dialog.getByRole("button", { name: "Next month" });
  const close = dialog.getByRole("button", { name: "Close" });
  await next(page, close);
  await next(page, previous);
  // December is the last month the limits allow, so "Next month" reads as disabled there; it keeps its Tab stop.
  await expect(following).toBeDisabled();
  await next(page, following);
  await next(page, focused);
  await page.keyboard.press("PageUp");
  await page.keyboard.press("Shift+Tab");
  await expect(following).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(previous).toBeFocused();
  await next(page, following);
  await next(page, focused);
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(input).toHaveValue("2026-11-06");
  await expect(opener).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Space");
  await expect(input).toHaveValue("2026-11-05");
});

test(`keys: ${idOf("date-color-fields:2")}`, async ({ page }) => {
  await open(page, "date-color-fields");
  const main = example(page, "DateColorFieldsExample");
  const long = main.getByLabel("Time", { exact: true });
  const short = main.getByLabel("Time, 12-hour", { exact: true });
  for (const [typed, key, shown, twelve] of [
    ["930", "Tab", "09:30", "9:30 AM"],
    ["9:30 pm", "Enter", "21:30", "9:30 PM"],
    ["21", "Tab", "21:00", "9:00 PM"],
  ] as const) {
    await long.fill("");
    await long.pressSequentially(typed);
    await page.keyboard.press(key);
    await expect(long).toHaveValue(shown);
    await expect(short).toHaveValue(twelve);
  }
});

test(`keys: ${idOf("date-color-fields:3")}`, async ({ page }) => {
  await open(page, "date-color-fields");
  const colour = example(page, "DateColorFieldsExample").getByRole("group", { name: "Label colour" });
  const swatches = colour.locator(".ui-color__swatch");
  await expect(swatches).toHaveCount(4);
  await swatches.first().focus();
  await next(page, swatches.nth(1));
  await page.keyboard.press("Enter");
  await expect(swatches.nth(1)).toHaveAttribute("aria-pressed", "true");
  await next(page, swatches.nth(2));
  await page.keyboard.press("Space");
  await expect(swatches.nth(2)).toHaveAttribute("aria-pressed", "true");
  await next(page, swatches.nth(3));
  const none = colour.locator(".ui-color__none");
  await next(page, none);
  await next(page, colour.locator(".ui-color__native"));
  await tabTo(page, colour.getByLabel("Hex code, like #3D5A80"));
  await tabTo(page, none, "Shift+Tab");
});

test(`keys: ${idOf("new-password:0")}`, async ({ page }) => {
  await open(page, "new-password");
  const form = example(page, "NewPasswordExample").locator("form").first();
  const password = form.locator('input[autocomplete="new-password"]').first();
  const repeat = form.locator('input[autocomplete="new-password"]').nth(1);
  const toggles = form.locator(".ui-field__toggle");
  const generate = form.getByRole("button", { name: "Generate a password" });
  await password.focus();
  await next(page, toggles.first());
  await next(page, generate);
  await next(page, repeat);
  await next(page, toggles.nth(1));
  // Copy is there once a password is generated.
  await generate.press("Enter");
  await generate.focus();
  await next(page, form.getByRole("button", { name: "Copy" }));
  await next(page, repeat);
  for (const [field, toggle] of [
    [password, toggles.first()],
    [repeat, toggles.nth(1)],
  ] as const) {
    await toggle.press("Enter");
    await expect(field).toHaveAttribute("type", "text");
    await field.press("Enter");
    await expect(field).toHaveAttribute("type", "password");
  }
});

test(`keys: ${idOf("totp-setup:0")}`, async ({ page }) => {
  await open(page, "totp-setup");
  const main = example(page, "TotpExample");
  const form = main.locator("form").first();
  const code = form.getByRole("textbox");
  const confirm = form.getByRole("button", { name: "Confirm" });
  const done = main.getByRole("status").filter({ hasText: "Confirmed" });
  await code.focus();
  await code.pressSequentially("12345");
  await page.keyboard.press("Enter");
  await expect(done).toHaveCount(0);
  await code.pressSequentially("6");
  await page.keyboard.press("Enter");
  await expect(done).toHaveText("Confirmed 123456.");
  // Confirm is a stop once the code is complete.
  await page.keyboard.press("Shift+Tab");
  const copy = form.getByRole("button", { name: /copy/i });
  await expect(copy).toBeFocused();
  await next(page, code);
  await next(page, confirm);
});

test(`keys: ${idOf("checkbox-field:0")}`, async ({ page }) => {
  await open(page, "checkbox-field");
  const digest = example(page, "CheckboxFieldExample").getByRole("switch", { name: "Weekly digest" });
  await expect(digest).toBeChecked();
  await digest.focus();
  await page.keyboard.press("Space");
  await expect(digest).not.toBeChecked();
  await page.keyboard.press("Tab");
  await expect(example(page, "CheckboxFieldExample").getByRole("button", { name: "About Weekly digest" })).toBeFocused();
});
