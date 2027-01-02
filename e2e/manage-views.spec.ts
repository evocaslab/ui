// "Manage views" in a real browser: keyboard only, focus, Escape, undo, sharing and phone width.
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

async function saveViews(page: Page, ...names: string[]): Promise<void> {
  await page.locator("summary", { hasText: "Saved views" }).click();
  for (const name of names) {
    await page.getByRole("button", { name: "Save current view" }).click();
    await page.getByLabel("View name").fill(name);
    await page.getByRole("button", { name: "Save current view" }).click();
  }
}

/**
 * Vuetify's dialog focus trap looks at the first focus after the dialog opens one animation frame later, and moves
 * focus to the dialog's first control when that element is no longer in it. The journey below renames the row whose
 * button took that first focus, which removes the button; a test faster than one frame then loses the rename field's
 * focus (B-261215-manage-views-keyboard-flake). Waiting two frames lets the check finish before the rename starts.
 * A person cannot act within one frame, so the component needs no change.
 */
const settleFocusTrap = (page: Page): Promise<void> =>
  page.evaluate(() => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));

const rows = (page: Page) => page.getByRole("dialog").locator("[data-view-row]");
const order = (page: Page) => rows(page).evaluateAll((items) => items.map((item) => item.getAttribute("data-view-row")));

test("the views are reordered, renamed, removed and brought back by keyboard alone", async ({ page }) => {
  await openStyled(page, "/#/list-views");
  await saveViews(page, "Alpha", "Beta");
  const opener = page.getByRole("button", { name: "Manage views" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  // The demo puts another user's view into the store before it saves its own filter.
  expect(await order(page)).toEqual(["Team queue", "Open tasks", "Alpha", "Beta"]);

  await dialog.getByRole("button", { name: "Move Beta up" }).focus();
  await settleFocusTrap(page);
  await page.keyboard.press("Enter");
  await expect.poll(() => order(page)).toEqual(["Team queue", "Open tasks", "Beta", "Alpha"]);
  await expect(dialog.getByRole("button", { name: "Move Beta up" })).toBeFocused();

  await dialog.getByRole("button", { name: "Rename view Beta" }).focus();
  await page.keyboard.press("Enter");
  const field = dialog.getByLabel("New name for Beta");
  await expect(field).toBeFocused();
  // Escape leaves the field, not the dialog.
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("button", { name: "Rename view Beta" })).toBeFocused();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Gamma");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Rename view Gamma" })).toBeFocused();

  await dialog.getByRole("button", { name: "Remove view Gamma" }).focus();
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect.poll(() => order(page)).toEqual(["Team queue", "Open tasks", "Gamma", "Alpha"]);

  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(opener).toBeFocused();
});

test("a removal can still be undone after the dialog closes, and another user's view is read-only", async ({ page }) => {
  await openStyled(page, "/#/list-views");
  await saveViews(page, "Alpha");
  await page.getByRole("button", { name: "Manage views" }).click();
  const dialog = page.getByRole("dialog");
  const foreign = dialog.locator('[data-view-row="Team queue"]');
  await expect(foreign).toContainText("Shared by Ann");
  await expect(foreign.getByRole("button", { name: /^(Rename|Remove)/u })).toHaveCount(0);
  await dialog.getByLabel("Who can see Alpha").selectOption({ label: "Shared: Support team" });
  await dialog.getByRole("button", { name: "Remove view Alpha" }).click();
  await dialog.getByRole("button", { name: "Close", exact: true }).last().click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator("[data-view-apply]", { hasText: "Alpha" })).toHaveCount(1);
});

test.describe("on a phone", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("the dialog fits, with 44 px targets", async ({ page }) => {
    await openStyled(page, "/#/list-views");
    // The phone toolbar folds Saved views under "More".
    await page.getByRole("button", { name: "More" }).click();
    await saveViews(page, "A rather long view name that has to wrap on a phone");
    await page.getByRole("button", { name: "Manage views" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    const overflow = await dialog.locator(".v-card-text").evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBe(0);
    // Polled: the dialog scales in, and a box measured during that is smaller than it ends up.
    const tooSmall = () =>
      dialog.locator(".ui-manage-views :is(button, select)").evaluateAll((items) =>
        items.filter((item) => item.getBoundingClientRect().height < 44 || item.getBoundingClientRect().width < 44).map((item) => item.outerHTML),
      );
    await expect.poll(tooSmall).toEqual([]);
  });
});
