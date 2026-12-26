// B-261206-polish-shell-footer: the menu's footer (UiNavFooter) and every row in it lie inside the menu's box, expanded
// and collapsed, at desktop and phone width. jsdom has no layout, so the boxes are measured in a browser.
import { expect, test, type Page } from "@playwright/test";

import { openStyled, shellSettled } from "./styled";

async function expectFooterInside(page: Page, label: string): Promise<void> {
  const rail = await page.locator(".shell-frame .ui-shell__rail, .ui-shell__rail").first().boundingBox();
  expect(rail, `${label}: rail`).not.toBeNull();
  if (rail === null) return;
  const boxes = await page.locator(".ui-shell__rail .ui-nav-footer, .ui-shell__rail .ui-nav-footer__row").evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x, y, width, height };
    }),
  );
  expect(boxes.length, `${label}: footer boxes`).toBeGreaterThan(1);
  for (const box of boxes) {
    expect(box.x, `${label}: left`).toBeGreaterThanOrEqual(rail.x - 0.5);
    expect(box.x + box.width, `${label}: right`).toBeLessThanOrEqual(rail.x + rail.width + 0.5);
    expect(box.y, `${label}: top`).toBeGreaterThanOrEqual(rail.y - 0.5);
    expect(box.y + box.height, `${label}: bottom`).toBeLessThanOrEqual(rail.y + rail.height + 0.5);
  }
}

test.describe("desktop 1280", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("the footer lies inside the menu, expanded and collapsed", async ({ page }) => {
    await openStyled(page, "/#/app-shell");
    await expectFooterInside(page, "expanded");
    await page.locator(".shell-frame [data-testid=nav-mode]").click();
    await page.locator(".shell-frame [data-testid=nav-mode-compact]").check({ force: true });
    await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--collapsed/);
    await shellSettled(page);
    await expectFooterInside(page, "collapsed");
  });
});

test.describe("phone 390", () => {
  test.use({ viewport: { width: 390, height: 800 }, reducedMotion: "reduce" });

  test("the footer lies inside the open drawer", async ({ page }) => {
    await openStyled(page, "/#/app-shell");
    await page.locator("[data-testid=shell-menu-open]").click();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await expectFooterInside(page, "drawer");
  });
});
