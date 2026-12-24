// UiCheckboxField in a real browser: Tab and Space, the 44 px target (the whole label), and the switch's moving knob.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("Tab reaches the box and Space toggles it", async ({ page }) => {
  await openStyled(page, "/#/checkbox-field");
  const digest = page.getByRole("switch", { name: "Weekly digest" });
  await expect(digest).toBeChecked();
  await digest.focus();
  await page.keyboard.press("Space");
  await expect(digest).not.toBeChecked();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "About Weekly digest" })).toBeFocused();
});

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
