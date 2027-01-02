// B-270102-list-rows-layout-and-look: the rows layout at 360 and 1280 px, light and dark, on a real list page of 20
// one-line records: at least 14 of them in 900 px, a hairline and no box per row, and on a phone the first record starts
// within 200 px of the page's title. The pictures are the baselines of the look.
import { expect, test } from "@playwright/test";

import { example } from "./a11yKeysPage";
import { fontPin, snapToWholePixel } from "./pin";
import { openStyled, switchToDark } from "./styled";

const WINDOW = 900;

for (const scheme of ["light", "dark"] as const) {
  for (const width of [360, 1280] as const) {
    test(`${String(width)} px (${scheme}): 14 one-line rows in ${String(WINDOW)} px, hairlines and no boxes`, async ({ page }) => {
      await page.setViewportSize({ width, height: WINDOW });
      await openStyled(page, "/#/list-layouts");
      if (scheme === "dark") await switchToDark(page);

      const screen = example(page, "ListRowsExample").locator(".ui-page");
      const list = screen.locator(".ui-list");
      await expect(list).toHaveAttribute("data-layout", "rows");
      const rows = list.locator("li.ui-list__line");
      await expect(rows).toHaveCount(20);

      const boxes = await rows.evaluateAll((nodes) =>
        nodes.map((node) => {
          const { top, bottom } = node.getBoundingClientRect();
          const { borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth } = getComputedStyle(node);
          return { top, bottom, lines: node.getAttribute("data-lines"), borders: [borderTopWidth, borderRightWidth, borderBottomWidth, borderLeftWidth] };
        }),
      );
      const start = boxes[0]?.top ?? Number.NaN;
      expect(boxes.every((box) => box.lines === "1")).toBe(true);
      expect(boxes.filter((box) => box.bottom - start <= WINDOW).length).toBeGreaterThanOrEqual(14);
      for (const { borders } of boxes) expect(borders).toEqual(["0px", "0px", "1px", "0px"]);

      if (width === 360) {
        const pageTop = await screen.evaluate((node) => node.getBoundingClientRect().top);
        expect(start - pageTop).toBeLessThanOrEqual(200);
      }

      // The whole screen fits this window below the demo's sticky bar, which would cover the toolbar in the picture.
      await page.setViewportSize({ width, height: 1500 });
      await screen.evaluate((node) => {
        node.scrollIntoView({ block: "center" });
      });
      await snapToWholePixel(screen);
      await page.mouse.move(0, 0);
      await expect(screen).toHaveScreenshot(`rows-${scheme}-${String(width)}.png`, { animations: "disabled", caret: "hide", maxDiffPixelRatio: 0.01, stylePath: fontPin });
    });
  }
}

test("360 px: a wide actions slot wraps beside the title instead of crushing it or scrolling the page", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: WINDOW });
  await openStyled(page, "/#/list-layouts");
  const row = example(page, "ListRowsExample").locator("li.ui-list__line").first();
  await row.locator(".ui-list__line-actions").evaluate((actions) => {
    const button = actions.querySelector("button");
    if (button !== null) for (let more = 0; more < 4; more += 1) actions.append(button.cloneNode(true));
  });
  const title = await row.locator(".ui-list__line-main").boundingBox();
  expect(title?.width ?? 0).toBeGreaterThanOrEqual(90);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
