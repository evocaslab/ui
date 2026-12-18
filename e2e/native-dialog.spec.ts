// useNativeDialog in a real browser (B-261127-poc-parts-followups): jsdom has no `<dialog>` (the tests use the stand-ins
// of `@evocaslab/ui/testing`), so the browser's own focus moves are checked here, on the NativeDialogExample.
import { expect, test } from "@playwright/test";

test("the native dialog takes focus, closes with Escape and gives focus back to the opener", async ({ page }) => {
  await page.goto("/#/busy-scroll-dialog");
  const opener = page.getByRole("button", { name: "Open the native dialog" });
  await opener.focus();
  await opener.press("Enter");

  const dialog = page.getByRole("dialog", { name: "Native dialog" });
  await expect(dialog).toBeVisible();
  // Polled, not read once: focus and the scroll lock follow the dialog's open by a tick, and on a loaded machine a
  // single read came too early (B-261129-e2e-flaky-under-load).
  await expect.poll(async () => dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await expect.poll(async () => page.evaluate(() => document.documentElement.style.overflow)).toBe("hidden");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
  await expect.poll(async () => page.evaluate(() => document.documentElement.style.overflow)).toBe("");
});

test("UiNativeConfirmDialog focuses Cancel, and Escape or a backdrop click cancels back to the opener", async ({ page }) => {
  await page.goto("/#/confirm");
  const opener = page.getByRole("button", { name: "Native: delete (Cancel is focused)" });
  const dialog = page.getByRole("dialog", { name: "Delete template?" });

  await opener.focus();
  await opener.press("Enter");
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();

  await opener.press("Enter");
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Kept.", { exact: true })).toBeVisible();
});

test("a button of the dialog's form closes it with its value", async ({ page }) => {
  await page.goto("/#/busy-scroll-dialog");
  const opener = page.getByRole("button", { name: "Open the native dialog" });
  await opener.click();
  const dialog = page.getByRole("dialog", { name: "Native dialog" });
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Last answer: ok")).toBeVisible();
  await expect(opener).toBeFocused();
});
