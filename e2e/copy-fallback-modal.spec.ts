// The textarea fallback of copyText inside a modal <dialog> (B-261207-copy-fallback-in-modal-dialog): showModal() makes
// everything outside the dialog inert, so a textarea appended to <body> cannot be selected or copied. Plain http has no
// navigator.clipboard, which is forced here by deleting it before the page loads.
import { expect, test } from "@playwright/test";

test("a copy button inside a modal dialog copies over the textarea fallback", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  });
  await page.goto("/#/copy-time");
  const button = page.getByRole("button", { name: "Copy the invite link" });
  await expect(button).toBeVisible();

  // Move the real, mounted button (its Vue handler stays) into a dialog opened with showModal.
  await page.evaluate(() => {
    const copied: string[] = [];
    (window as unknown as { copied: string[] }).copied = copied;
    document.addEventListener("copy", () => copied.push(document.getSelection()?.toString() ?? ""));
    const dialog = document.createElement("dialog");
    dialog.setAttribute("aria-label", "Copy in a modal");
    const target = document.querySelector<HTMLButtonElement>('button[aria-label="Copy the invite link"]');
    if (target === null) throw new Error("copy button not found");
    dialog.append(target);
    document.body.append(dialog);
    dialog.showModal();
  });
  const dialog = page.getByRole("dialog", { name: "Copy in a modal" });
  await expect(dialog).toBeVisible();

  await dialog.getByRole("button", { name: "Copy the invite link" }).click();

  expect(await page.evaluate(() => (window as unknown as { copied: string[] }).copied)).toEqual([
    "https://app.example.com/invite/9f2c",
  ]);
  // Focus goes back to the button inside the dialog.
  await expect(dialog.getByRole("button", { name: "Copy the invite link" })).toBeFocused();
});
