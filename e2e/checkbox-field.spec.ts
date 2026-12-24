// UiCheckboxField in a real browser: the 44 px target (the whole label). Its keys are in a11y-keys-forms.spec.ts.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("the whole label is a target of at least 44 px", async ({ page }) => {
  await openStyled(page, "/#/checkbox-field");
  for (const label of await page.locator(".ui-check__label").all()) {
    const box = await label.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(box?.width).toBeGreaterThanOrEqual(44);
  }
  const monday = page.getByRole("checkbox", { name: "Monday" });
  await page.locator(".ui-check__label", { hasText: "Monday" }).click();
  await expect(monday).not.toBeChecked();
});
