// UiListToolbar in a real browser (B-261126-list-toolbar-find-align): in the find group, plain buttons and the
// <details> menu summaries share one top and bottom edge, at phone and desktop width, light and dark. jsdom has no
// layout, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

async function open(page: Page, theme: "light" | "dark"): Promise<void> {
  await page.goto("/#/list-toolbar-parts");
  await expect(page.locator(".ui-toolbar__find").first()).toBeVisible();
  if (theme === "dark") {
    await page.getByLabel("Dark theme").check({ force: true });
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.waitForLoadState("networkidle");
}

type Edge = { name: string; top: number; bottom: number };

/** Top and bottom edge of every visible button and menu summary in the first find group. */
async function edges(page: Page): Promise<Edge[]> {
  return page.locator(".ui-toolbar__find").first().evaluate((group) => {
    const controls = group.querySelectorAll<HTMLElement>(":scope button.ui-list__btn, :scope details > summary.ui-list__btn");
    return [...controls]
      // A menu's content is not part of the row, open or closed (closed <details> content keeps an offsetParent).
      .filter((el) => el.offsetParent !== null && el.closest("details > :not(summary)") === null)
      .map((el) => {
        const box = el.getBoundingClientRect();
        return { name: (el.textContent ?? "").trim(), top: Math.round(box.top), bottom: Math.round(box.bottom) };
      });
  });
}

for (const theme of ["light", "dark"] as const) {
  for (const width of [360, 1280]) {
    test(`find group: buttons and menus share one top and bottom edge at ${String(width)} px, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await open(page, theme);
      const all = await edges(page);
      expect(all.some((e) => e.name !== "")).toBe(true);
      // Controls on the same wrapped line (their tops within half a control height) must match exactly.
      for (const a of all) {
        for (const b of all) {
          if (Math.abs(a.top - b.top) < 20) expect([b.name, b.top, b.bottom]).toEqual([b.name, a.top, a.bottom]);
        }
      }
    });
  }
}
