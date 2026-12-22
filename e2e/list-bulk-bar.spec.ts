// B-261207-list-bulk-bar-and-toolbar-wrap-review: the bulk-action bar with rows selected (/#/list-group-edit) and the
// toolbar's wrap. (1) The bar's buttons share the toolbar's 40 px control height (they were 36 px). (2) Axe colour-contrast
// passes on the bar in light and dark. (3) In forced colours the bar keeps a visible border. (4) Wrap decision: at a
// 1100 px viewport the demo card is only ~634 px wide (sidebar and gutters), so Find and Views stack there; in a wider
// card they share a row, so the stacking is the narrow demo card, not the wrap rule.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface Violation {
  id: string;
  nodes: { target: string[] }[];
}

async function openWithTwoSelected(page: Page): Promise<void> {
  await openStyled(page, "/#/list-group-edit");
  const boxes = page.locator('.ui-list input[type="checkbox"]');
  await boxes.nth(1).check();
  await boxes.nth(2).check();
  await expect(page.locator(".ui-list__bulk")).toBeVisible();
}

test.describe("bulk bar", () => {
  test.use({ viewport: { width: 1280, height: 900 }, locale: "en", timezoneId: "UTC" });

  test("its buttons are as tall as the toolbar's controls", async ({ page }) => {
    await openWithTwoSelected(page);
    const bulk = await page.locator(".ui-list__bulk button").evaluateAll((all) => all.map((el) => Math.round(el.getBoundingClientRect().height)));
    const bar = await page.locator('.ui-list__toolbar [data-group="layout"]').getByRole("button", { name: "Cards" }).evaluate((el) => Math.round(el.getBoundingClientRect().height));
    expect(bulk.length).toBeGreaterThan(1);
    expect(bulk).toEqual(bulk.map(() => bar));
  });

  for (const scheme of ["light", "dark"] as const) {
    test(`it passes colour contrast, ${scheme}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await openWithTwoSelected(page);
      if (scheme === "dark") await switchToDark(page);
      await page.addScriptTag({ path: axePath });
      const found = await page.evaluate(async () => {
        const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
        const result = await axe.run({ include: [[".ui-list__bulk"]] }, { runOnly: { type: "rule", values: ["color-contrast"] } });
        return result.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
      });
      expect(found).toEqual([]);
    });
  }

  test("forced colours keep a visible border on the bar and its buttons", async ({ page }) => {
    await page.emulateMedia({ forcedColors: "active" });
    await openWithTwoSelected(page);
    const borders = await page.locator(".ui-list__bulk, .ui-list__bulk button").evaluateAll((all) =>
      all.map((el) => {
        const style = getComputedStyle(el);
        return { width: style.borderTopWidth, style: style.borderTopStyle, colour: style.borderTopColor, canvas: style.backgroundColor };
      }),
    );
    for (const border of borders) {
      expect(border.style).toBe("solid");
      expect(border.width).not.toBe("0px");
      expect(border.colour).not.toBe("rgba(0, 0, 0, 0)");
      expect(border.colour).not.toBe(border.canvas);
    }
  });
});

test.describe("toolbar wrap", () => {
  test("at 1100 px the narrow demo card stacks Find and Views; a wide card puts them on one row", async ({ page }) => {
    const rows = async (width: number): Promise<{ card: number; find: number; views: number }> => {
      await page.setViewportSize({ width, height: 900 });
      await openStyled(page, "/#/list-group-edit");
      await expect(page.locator('.ui-list__toolbar [data-group="views"]').first()).toBeVisible();
      return page.evaluate(() => {
        const top = (name: string): number => document.querySelector(`.ui-list__toolbar [data-group="${name}"]`)?.getBoundingClientRect().y ?? -1;
        return { card: document.querySelector(".ui-list")?.getBoundingClientRect().width ?? 0, find: top("find"), views: top("views") };
      });
    };
    const narrow = await rows(1100);
    expect(narrow.card).toBeLessThan(700);
    expect(Math.abs(narrow.views - narrow.find)).toBeGreaterThan(8);
    const wide = await rows(1600);
    expect(wide.card).toBeGreaterThan(1000);
    expect(Math.abs(wide.views - wide.find)).toBeLessThan(1);
  });
});
