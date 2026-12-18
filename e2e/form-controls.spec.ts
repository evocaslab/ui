// UiMultiSelectField, UiNumberField and compact fields in a real browser (B-261209-fields-rules-integration): the panel
// floats over the table that would clip it, a press toggles a choice, and a compact cell keeps a 44 px touch target.
// jsdom has no layout, so the boxes are measured here.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("a compact table cell: the choices float over the clipping wrapper and a press toggles one", async ({ page }) => {
  await openStyled(page, "/#/select-field");
  const table = page.locator('[data-demo-state="select-compact"]');
  const box = table.getByRole("combobox", { name: "Tags, row 2" });
  await box.click();
  const list = page.getByRole("dialog", { name: "Tags, row 2" });
  await expect(list).toBeInViewport({ ratio: 1 });
  await list.getByText("Dry", { exact: true }).click();
  await expect(box).toContainText("Dry");
  await expect(list).toBeVisible();
  await page.getByRole("heading", { level: 1 }).click();
  await expect(list).toBeHidden();
});

// A host's broad `.page button:not(.x)` reset (specificity 0,2,1) must not reshape the multi-select's button, as for
// `.ui-field__toggle`: the box keeps no padding of its own, no border and a transparent background.
test("the multi-select button keeps its look under a broad host button style", async ({ page }) => {
  await openStyled(page, "/#/select-field");
  const button = page.locator('[data-demo-state="select-compact"]').getByRole("combobox", { name: "Tags, row 2" });
  const before = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return { border: style.borderTopWidth, background: style.backgroundColor, margin: style.marginTop, font: style.fontSize, padding: style.paddingLeft };
  });
  await page.addStyleTag({
    content: ".v-main button:not(.nope) { margin: 17px; padding: 23px; border: 5px solid red; background: yellow; font: 31px serif; color: red; border-radius: 20px; }",
  });
  const after = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    return { border: style.borderTopWidth, background: style.backgroundColor, margin: style.marginTop, font: style.fontSize, padding: style.paddingLeft };
  });
  expect(after).toEqual(before);
});

test("compact is lower than the default height", async ({ page }) => {
  await openStyled(page, "/#/select-field");
  const cell = await page.locator('[data-demo-state="select-compact"] .ui-field__box').first().boundingBox();
  const normal = await page.locator('.ui-field:has([data-demo-state="select-error"]) .ui-field__box').boundingBox();
  expect(cell).not.toBeNull();
  expect(normal).not.toBeNull();
  if (cell !== null && normal !== null) expect(cell.height).toBeLessThan(normal.height);
});

test.describe("touch", () => {
  test.use({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });

  test("compact fields keep 44 px for a finger", async ({ page }) => {
    await openStyled(page, "/#/select-field");
    const boxes = page.locator('[data-demo-state="select-compact"] .ui-field__box');
    for (const box of await boxes.all()) {
      expect((await box.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test("360 px: the number field and its buttons stay inside the page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openStyled(page, "/#/number-field");
  for (const field of await page.locator(".ui-number").all()) {
    const box = await field.boundingBox();
    expect(box).not.toBeNull();
    if (box !== null) expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
});
