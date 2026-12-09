// B-261206-polish-list-toolbar: every control of the list toolbar, in every group, has one height, and neighbours on one
// row keep one gap. jsdom has no layout, so the boxes are measured in a browser (desktop and phone width).
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

type Box = { name: string; group: string; x: number; y: number; width: number; height: number };

for (const width of [1280, 360]) {
  test(`${String(width)} px: toolbar controls share one height and one gap`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStyled(page, "/#/list-toolbar-parts");
    await expect(page.locator(".ui-list__toolbar [data-group]").first()).toBeVisible();
    await page.evaluate(async () => document.fonts.ready.then(() => undefined));
    const boxes = await page.locator(".ui-list__toolbar").first().evaluate((bar): Box[] =>
      [...bar.querySelectorAll<HTMLElement>("[data-group]")].flatMap((group) =>
        [...group.querySelectorAll<HTMLElement>("button, summary, input, select")]
          // A menu's content is not part of the row, open or closed.
          .filter((el) => el.offsetParent !== null && el.closest("details > :not(summary)") === null && el.closest("[role=menu]") === null)
          .map((el) => {
            const box = el.getBoundingClientRect();
            return { name: (el.textContent ?? el.tagName).trim(), group: group.dataset["group"] ?? "", x: box.x, y: box.y, width: box.width, height: box.height };
          }),
      ),
    );
    expect(boxes.length).toBeGreaterThan(2);
    const heights = new Set(boxes.map((box) => Math.round(box.height)));
    expect([...heights], `heights: ${boxes.map((box) => `${box.name}=${String(box.height)}`).join(", ")}`).toHaveLength(1);
    // Neighbours on one row (same top) in one group keep the same gap.
    const gaps = new Set<number>();
    for (const a of boxes) {
      const next = boxes
        .filter((b) => b.group === a.group && Math.abs(b.y - a.y) < 1 && b.x > a.x)
        .sort((p, q) => p.x - q.x)[0];
      if (next !== undefined) gaps.add(Math.round(next.x - (a.x + a.width)));
    }
    expect([...gaps], "horizontal gaps between neighbours").toHaveLength(1);
  });
}
