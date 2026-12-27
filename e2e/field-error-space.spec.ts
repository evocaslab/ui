// B-261223-consumer-gaps-panel-fields: a field with `ui-reserve-errors` keeps one line free for its message, so a message
// that appears on blur does not move the control below (the click that left the field would miss it). jsdom has no
// layout, so this runs in a real browser.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("an error message does not move the control below it", async ({ page }) => {
  await openStyled(page, "/#/form-fields");
  const field = page.getByLabel("Reference");
  const below = page.getByRole("button", { name: "A button that must not move when the message appears" });
  await below.scrollIntoViewIfNeeded();
  const before = await below.boundingBox();
  await field.fill("ab");
  await expect(page.getByText("Use at least 3 characters.", { exact: true })).toBeVisible();
  const after = await below.boundingBox();
  expect(after?.y).toBeCloseTo(before?.y ?? 0, 0);
});
