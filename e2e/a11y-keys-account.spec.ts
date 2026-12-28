// B-261205-a11y-registry-keys-walk: the account and security pages' registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** Rename a passkey by keys: Esc drops the edit, Enter saves it, and the focus returns to Rename both times. */
async function renameKeys(page: Page, main: Locator): Promise<void> {
  const rename = main.getByRole("button", { name: "Rename Work laptop" });
  const field = main.locator(".ui-creds__edit input");
  await rename.focus();
  await page.keyboard.press("Enter");
  await expect(field).toBeFocused();
  await field.fill("Dropped");
  await page.keyboard.press("Escape");
  await expect(field).toBeHidden();
  await expect(rename).toBeFocused();
  await page.keyboard.press("Enter");
  await field.fill("Home laptop");
  await page.keyboard.press("Enter");
  await expect(main.getByRole("button", { name: "Rename Home laptop" })).toBeFocused();
}

test(`keys: ${idOf("credentials:0")}`, async ({ page }) => {
  await open(page, "credentials");
  const main = example(page, "CredentialsExample");
  await main.getByRole("checkbox", { name: "This account also has a password" }).check();
  await tabTo(page, main.getByRole("button", { name: "Rename Work laptop" }));
  await tabTo(page, main.getByRole("button", { name: "Remove Work laptop" }));
  await renameKeys(page, main);
});

test(`keys: ${idOf("credentials:1")}`, async ({ page }) => {
  await open(page, "credentials");
  const main = example(page, "CredentialsExample");
  const setUp = main.getByRole("button", { name: "Set up Authenticator app" });
  const dialog = page.getByRole("dialog");
  const password = dialog.locator('input[autocomplete="current-password"]');
  const raise = async (): Promise<void> => {
    await setUp.focus();
    await page.keyboard.press("Enter");
    await expect(password).toBeFocused();
  };
  await raise();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(setUp).toBeVisible();
  // Arrows switch between the methods.
  await raise();
  const byPassword = dialog.getByTestId("step-up-password").and(dialog.getByRole("radio"));
  const byCode = dialog.getByTestId("step-up-totp").and(dialog.getByRole("radio"));
  await byPassword.focus();
  await page.keyboard.press("ArrowDown");
  await expect(byCode).toBeChecked();
  await page.keyboard.press("ArrowUp");
  await expect(byPassword).toBeChecked();
  await password.fill("secret");
  await page.keyboard.press("Control+Enter");
  await expect(dialog).toBeHidden();
  await expect(setUp).toBeHidden();
  await main.getByRole("button", { name: "Remove Authenticator app" }).press("Enter");
  await expect(password).toBeFocused();
  await password.fill("secret");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(setUp).toBeVisible();
});

test(`keys: ${idOf("second-factor:0")}`, async ({ page }) => {
  await open(page, "second-factor");
  const main = example(page, "SecondFactorExample");
  const add = main.getByRole("button", { name: /add/i }).first();
  const said = main.getByRole("status").filter({ hasText: "Chosen:" });
  await add.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, add);
  for (const key of ["Enter", "Space"]) {
    await open(page, "second-factor");
    await add.focus();
    await expect(said).not.toContainText("Open the account page.");
    await page.keyboard.press(key);
    await expect(said).toContainText("Open the account page.");
  }
});

test(`keys: ${idOf("second-factor:1")}`, async ({ page }) => {
  await open(page, "second-factor");
  const main = example(page, "SecondFactorExample");
  const radios = main.getByRole("radio");
  const said = main.getByRole("status").filter({ hasText: "Chosen:" });
  // The chosen method (the second of three) is where Tab enters the group.
  await expect(radios.nth(1)).toBeChecked();
  await main.getByRole("button", { name: /add/i }).last().focus();
  await page.keyboard.press("Tab");
  await expect(radios.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(radios.nth(2)).toBeChecked();
  await expect(radios.nth(2)).toBeFocused();
  await expect(said).toContainText("Chosen: recovery.");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(radios.first()).toBeChecked();
  await expect(said).toContainText("Chosen: passkey.");
});

test(`keys: ${idOf("security-panel:1")}`, async ({ page }) => {
  await open(page, "security-panel");
  await renameKeys(page, example(page, "SecurityPanelExample"));
});

test(`keys: ${idOf("shown-once-link:0")}`, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "shown-once-link");
  const main = example(page, "ShownOnceLinkExample");
  const field = main.getByRole("textbox", { name: "Invitation link" });
  const copy = main.getByRole("button", { name: "Copy Invitation link" });
  const clipboard = (): Promise<string> => page.evaluate(() => navigator.clipboard.readText());

  await tabTo(page, field);
  const selected = await field.evaluate((node: HTMLInputElement) => node.value.slice(node.selectionStart ?? 0, node.selectionEnd ?? 0));
  expect(selected).toBe("https://app.example.com/invite/9f2c");
  await page.keyboard.press("Tab");
  await expect(copy).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    await page.evaluate(() => navigator.clipboard.writeText(""));
    await page.keyboard.press(key);
    await expect.poll(clipboard).toBe("https://app.example.com/invite/9f2c");
  }
});
