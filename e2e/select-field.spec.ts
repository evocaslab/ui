// UiSelectField in a real browser: in the filled variant with a button in the end slot, the label stays clear of the
// chevron (it used to run under it), and a number value stays a number in the model.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("the filled label ends before the chevron when the end slot is used", async ({ page }) => {
  await openStyled(page, "/#/select-field");
  const field = page.locator(".ui-select", { has: page.getByRole("button", { name: "Reset the size" }) });
  const label = await field.locator(".ui-field__label").boundingBox();
  const chevron = await field.locator(".ui-select__chevron").boundingBox();
  expect(label).not.toBeNull();
  expect(chevron).not.toBeNull();
  if (label !== null && chevron !== null) expect(label.x + label.width).toBeLessThanOrEqual(chevron.x);
});

test("a number option keeps its type in the model", async ({ page }) => {
  await openStyled(page, "/#/select-field");
  await page.getByLabel("Package size", { exact: false }).selectOption({ label: "Large" });
  await expect(page.locator('p[role="status"]', { hasText: "size 10 (number)" })).toBeVisible();
});
