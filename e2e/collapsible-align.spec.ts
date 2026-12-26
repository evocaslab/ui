// B-261206-polish-layout-alignment: in a collapsible the chevron sits on the trigger's centre line, and an action
// beside the trigger (the "Add item" button) sits on the same line. Measured in a browser; jsdom has no layout.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

const TOLERANCE = 1;

for (const width of [1280, 360]) {
  test(`${String(width)} px: chevron, trigger and action share one centre line`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await openStyled(page, "/#/collapsible");
    const centres = await page.locator(".ui-collapsible").evaluateAll((all) =>
      all.flatMap((root) => {
        const mid = (el: Element | null): number | undefined => {
          const box = el?.getBoundingClientRect();
          return box === undefined ? undefined : box.top + box.height / 2;
        };
        const trigger = root.querySelector(".ui-collapsible__trigger");
        const chevron = root.querySelector(".ui-collapsible__chevron");
        const action = root.querySelector(".ui-collapsible__actions button");
        const t = mid(trigger);
        if (t === undefined) return [];
        return [{ name: (trigger?.textContent ?? "").trim().slice(0, 24), trigger: t, chevron: mid(chevron), action: mid(action) }];
      }),
    );
    expect(centres.length).toBeGreaterThan(3);
    for (const row of centres) {
      if (row.chevron !== undefined) expect(Math.abs(row.chevron - row.trigger), `${row.name}: chevron`).toBeLessThanOrEqual(TOLERANCE);
      if (row.action !== undefined) expect(Math.abs(row.action - row.trigger), `${row.name}: action`).toBeLessThanOrEqual(TOLERANCE);
    }
    expect(centres.some((row) => row.action !== undefined), "a collapsible with an action is on the page").toBe(true);
  });
}

// Focus or a click can still scroll a box with "overflow: hidden". While the section grows the browser takes that scroll
// back, a button moves away between press and release, and the click is lost.
test("the box of a section cannot be scrolled, so a button stays under the pointer while it opens", async ({ page }) => {
  await openStyled(page, "/#/collapsible");
  const scrolled = await page.locator(".ui-collapsible__clip").evaluateAll((boxes) =>
    boxes.map((box) => {
      box.scrollTop = 1000;
      return box.scrollTop;
    }),
  );
  expect(scrolled.length).toBeGreaterThan(3);
  expect(scrolled.filter((top) => top !== 0)).toEqual([]);
});

// The mark's box can be centred while its ink is not, so this one measures the ink.
test("the ink of the mark is on the middle of the row, closed and open, also under two lines", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await openStyled(page, "/#/collapsible-group");
  const rows = page.locator(".ui-collapsible-group .ui-collapsible__trigger");
  expect(await rows.count()).toBe(3);
  for (const row of await rows.all()) {
    const mark = row.locator(".ui-collapsible__chevron");
    const middle = await row.evaluate((element) => {
      const box = element.getBoundingClientRect();
      const badge = element.querySelector(".ui-collapsible__chevron")?.getBoundingClientRect();
      return Math.abs(box.top + box.height / 2 - ((badge?.top ?? 0) + (badge?.height ?? 0) / 2));
    });
    expect(middle).toBeLessThanOrEqual(TOLERANCE);
    // The corner of the turned square and its two ends, from the computed matrix.
    const off = await mark.evaluate((element) => {
      const style = getComputedStyle(element, "::before");
      const matrix = new DOMMatrix(style.transform);
      const half = Number.parseFloat(style.width) / 2;
      const ys = [[half, half], [-half, half], [half, -half]].map(([x, y]) => matrix.transformPoint({ x: x ?? 0, y: y ?? 0 }).y);
      return (Math.max(...ys) + Math.min(...ys)) / 2;
    });
    expect(Math.abs(off)).toBeLessThanOrEqual(TOLERANCE);
  }
});

test("a group has one line between two rows", async ({ page }) => {
  await openStyled(page, "/#/collapsible-group");
  const lines = await page.locator(".ui-collapsible-group > *").evaluateAll((all) => all.map((row) => getComputedStyle(row).borderTopWidth));
  expect(lines).toEqual(["0px", "1px", "1px", "1px"]);
});
