// B-261217-ui-list-toolbar-contrast-and-find-zone: three symptoms of the list toolbar, checked in the dark theme at
// 1280 px. (1) A selected layout button ("Cards") had near-black text on the dark ground and (2) the disabled
// default-view star was invisible: an app's own `button:disabled` / `button[aria-pressed]` colour (0,1,1) beat the
// library's one-class `color: inherit`; the specs inject such a rule, as the app does. (3) A zone stretched to the
// tallest one on its row spread its title and controls over the whole height (the label sat away from the top).
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const fontPin = resolve(process.cwd(), "e2e/visual.css");

/** A consumer app's global button colours: near-black, as the real app's theme gave them on its dark ground. */
const HOSTILE = "button:disabled { color: rgb(17, 17, 17); } button[aria-pressed='true'] { color: rgb(17, 17, 17); }";

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

test.describe("list toolbar, dark theme, 1280 px", () => {
  test.use({ viewport: { width: 1280, height: 900 }, colorScheme: "dark", locale: "en", timezoneId: "UTC" });

  test("a selected layout button keeps readable text under an app's button colour", async ({ page }) => {
    await openStyled(page, "/#/list-views");
    await switchToDark(page);
    await page.addStyleTag({ content: HOSTILE });
    await page.getByRole("button", { name: "Cards" }).first().click();
    const group = page.locator('.ui-list__toolbar [data-group="layout"]').first();
    const cards = group.getByRole("button", { name: "Cards" });
    await expect(cards).toHaveAttribute("aria-pressed", "true");
    await expect(cards).toHaveCSS("color", await group.evaluate((element) => getComputedStyle(element).color));
    await page.addScriptTag({ path: axePath });
    const violations = await page.evaluate(async () => {
      const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
      const result = await axe.run({ include: [['.ui-list__toolbar [data-group="layout"]']] }, { runOnly: { type: "rule", values: ["color-contrast"] } });
      return result.violations.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
    });
    expect(violations).toEqual([]);
    await expect(group).toHaveScreenshot("toolbar-layout-selected-dark.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
      stylePath: fontPin,
    });
  });

  test("the disabled default-view star stays visible in Saved views", async ({ page }) => {
    await openStyled(page, "/#/list-views");
    await switchToDark(page);
    await page.addStyleTag({ content: HOSTILE });
    await page.locator("summary", { hasText: "Saved views" }).click();
    await page.getByRole("button", { name: "Save current view" }).click();
    await page.getByLabel("View name").fill("Alpha");
    await page.getByRole("button", { name: "Save current view" }).click();
    const star = page.locator('[data-view-default][aria-disabled="true"]').first();
    await expect(star).toBeVisible();
    await expect(star).toHaveCSS("opacity", "1");
    await expect(star).toHaveCSS("color", await star.evaluate((element) => getComputedStyle(element.closest("li") ?? document.body).color));
    await expect(star).toHaveScreenshot("toolbar-default-star-dark.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
      stylePath: fontPin,
    });
  });

  test("a zone taller than its content keeps its title and controls at the top", async ({ page }) => {
    await openStyled(page, "/#/list-toolbar-parts");
    await switchToDark(page);
    await page.waitForLoadState("networkidle");
    // No zone on this page is stretched by its row mates, so make the Order zone taller than its content.
    await page.addStyleTag({ content: '.ui-list__toolbar [data-group="order"] { min-height: 160px; }' });
    const gaps = await page.locator('.ui-list__toolbar [data-group]').evaluateAll((groups) =>
      groups.map((group) => {
        const box = group.getBoundingClientRect();
        const title = group.querySelector(".ui-toolbar__title")?.getBoundingClientRect();
        return { name: group.getAttribute("data-group"), height: box.height, titleOffset: title ? title.top - box.top : 0 };
      }),
    );
    expect(gaps.length).toBeGreaterThan(2);
    // Border plus padding is about 5 px; the stretched Order zone showed 25 px.
    for (const gap of gaps) expect(gap.titleOffset, `${String(gap.name)} title offset`).toBeLessThan(10);
    // The stretched zone itself: title and controls stay at the top.
    const order = page.locator('.ui-list__toolbar [data-group="order"]').first();
    await expect(order).toHaveScreenshot("toolbar-zone-order-stretched-dark.png", {
      animations: "disabled",
      caret: "hide",
      maxDiffPixelRatio: 0.01,
      stylePath: fontPin,
    });
  });
});
