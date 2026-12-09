// UiQuantityField in a real browser (B-261126-quantity-field-width-disabled): two fields sharing one row at 360 px
// shrink with it instead of keeping the input's default width (about 20 characters), so neither sticks out of the row.
// jsdom has no layout, so the boxes are measured here.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("360 px: two quantity fields in one row stay inside the row", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openStyled(page, "/#/quantity-field");
  const fields = page.locator(".ui-quantity");
  await expect(fields).toHaveCount(6);
  const row = fields.nth(2).locator("xpath=..");
  const rowBox = await row.boundingBox();
  expect(rowBox).not.toBeNull();
  if (rowBox === null) return;
  expect(rowBox.x + rowBox.width).toBeLessThanOrEqual(360);
  for (const index of [2, 3]) {
    const box = await fields.nth(index).boundingBox();
    expect(box).not.toBeNull();
    if (box !== null) expect(box.x + box.width, `field ${String(index)}`).toBeLessThanOrEqual(rowBox.x + rowBox.width + 0.5);
  }
});

// B-261127-quantity-field-filled-label-overlap: the filled label sits inside the box, so a long one ran under the − and
// + buttons. It must end before the first button, resting and floated.
test("360 px: a filled field's long label ends before its buttons", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openStyled(page, "/#/quantity-field");
  const field = page.locator(".ui-field--filled.ui-quantity");
  const label = field.locator(".ui-field__label");
  const minus = field.locator(".ui-field__toggle").first();
  for (const state of ["resting", "floated"]) {
    if (state === "floated") await field.locator("input").focus();
    const labelBox = await label.boundingBox();
    const minusBox = await minus.boundingBox();
    expect(labelBox).not.toBeNull();
    expect(minusBox).not.toBeNull();
    if (labelBox !== null && minusBox !== null) expect(labelBox.x + labelBox.width, state).toBeLessThanOrEqual(minusBox.x);
  }
});
