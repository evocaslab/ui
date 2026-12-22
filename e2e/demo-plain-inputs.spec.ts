// B-261222-demo-unstyled-inputs-and-code-overflow: an example's own input has its button's height and a gap, and the
// theme example's script line stays inside its frame. jsdom has no layout, so the boxes are measured in a browser.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

for (const slug of ["url-state", "list-engine", "field-rules"]) {
  test(`${slug}: the input matches the button beside it and keeps a gap`, async ({ page }) => {
    await openStyled(page, `/#/${slug}`);
    const input = page.locator(".example-frame input.demo-input").first();
    // The first button after the input's label in the same row.
    const button = input.locator("xpath=ancestor::label[1]/following-sibling::button[1]");
    const box = await input.boundingBox();
    const next = await button.boundingBox();
    expect(box).not.toBeNull();
    expect(next).not.toBeNull();
    if (box === null || next === null) return;
    expect(next.height).toBeCloseTo(box.height, 0);
    expect(next.x - (box.x + box.width)).toBeGreaterThanOrEqual(8);
  });
}

for (const width of [360, 1280]) {
  test(`theme: the script line stays inside the frame at ${String(width)}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await openStyled(page, "/#/theme");
    const line = page.locator(".example-frame pre").first();
    await expect(line).toBeVisible();
    expect(await line.evaluate((pre) => pre.scrollWidth - pre.clientWidth)).toBeLessThanOrEqual(0);
  });
}
