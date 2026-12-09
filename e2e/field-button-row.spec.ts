// B-261206-polish-form-field-heights: a button beside a field has the box's height and a gap, in both variants.
// jsdom has no layout, so the boxes are measured in a browser.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

for (const state of ["field-button-row", "field-button-row-filled"]) {
  test(`${state}: the button matches the field box and keeps a gap`, async ({ page }) => {
    await openStyled(page, "/#/form-fields");
    const row = page.locator(`[data-demo-state="${state}"]`);
    const box = await row.locator(".ui-field__box").boundingBox();
    const button = await row.locator("button").boundingBox();
    expect(box).not.toBeNull();
    expect(button).not.toBeNull();
    if (box === null || button === null) return;
    expect(button.height).toBeCloseTo(box.height, 0);
    expect(button.y).toBeCloseTo(box.y, 0);
    expect(button.x - (box.x + box.width)).toBeGreaterThanOrEqual(8);
  });
}
