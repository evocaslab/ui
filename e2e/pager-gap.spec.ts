// The pager's groups (row count, page buttons, page size) keep a visible gap at desktop and phone width, and its page
// label reads right on the first, a middle and the last page (B-261206-polish-pagination). jsdom has no layout, so the
// boxes are measured here.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

for (const width of [1280, 360]) {
  test(`${String(width)} px: the pager groups never touch`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStyled(page, "/#/list-client-rows");
    const pager = page.locator(".ui-pager").first();
    await expect(pager.locator(".ui-pager__nav")).toBeVisible();
    const boxes = await pager.evaluate((el) =>
      Array.from(el.children)
        .filter((child) => !child.classList.contains("ui-stat__sr"))
        .map((child) => {
          const box = child.getBoundingClientRect();
          return { left: box.left, right: box.right, top: box.top, bottom: box.bottom };
        }),
    );
    expect(boxes.length).toBeGreaterThanOrEqual(3);
    for (const [index, box] of boxes.entries()) {
      const next = boxes[index + 1];
      if (next === undefined) continue;
      // On one row the horizontal gap counts, on a wrapped row the vertical one.
      const sameRow = next.top < box.bottom;
      const gap = sameRow ? next.left - box.right : next.top - box.bottom;
      expect(gap, `gap after group ${String(index)}`).toBeGreaterThanOrEqual(sameRow ? 16 : 8);
    }
  });
}

test("the page label names the page on the first, a middle and the last page", async ({ page }) => {
  await openStyled(page, "/#/list-client-rows");
  const nav = page.locator(".ui-pager__nav").first();
  const label = nav.locator(".ui-pager__page");
  const next = nav.getByRole("button", { name: /next/i });
  await expect(label).toHaveText(/^Page 1 of (\d+)$/);
  const total = Number(/of (\d+)/.exec((await label.textContent()) ?? "")?.[1]);
  expect(total).toBeGreaterThanOrEqual(3);
  await next.click();
  await expect(label).toHaveText(`Page 2 of ${String(total)}`);
  await expect(nav.locator("[aria-current=page]")).toHaveText("2");
  for (let step = 2; step < total; step += 1) await next.click();
  await expect(label).toHaveText(`Page ${String(total)} of ${String(total)}`);
  await expect(nav.locator("[aria-current=page]")).toHaveText(String(total));
  await expect(next).toBeDisabled();
});
