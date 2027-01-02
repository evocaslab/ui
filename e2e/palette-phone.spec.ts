// The command palette on a phone: an option is a column there, and no part of it may stretch it (jsdom has no layout).
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test.use({ viewport: { width: 390, height: 844 } });

test("every palette option is a compact column at 390 px", async ({ page }) => {
  await openStyled(page, "/#/command-palette");
  await page.getByRole("button", { name: "Open palette" }).first().click();
  const options = page.getByRole("dialog").getByRole("option");
  await expect(options.first()).toBeVisible();
  const heights = await options.evaluateAll((found) => found.map((option) => option.getBoundingClientRect().height));
  // Label, kind, group and keys stacked are about 90 px; the 8rem (128 px) label alone made them taller than this.
  expect(Math.max(...heights)).toBeLessThan(120);
});
