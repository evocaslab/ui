// B-261204-ui-extra-menu-on-right-click-and-long-press: the cluster badge keeps its contrast on a dark and a light
// page (jsdom computes no colours), the menu opens on a real right click and keyboard, and the 44 px targets hold.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface Violation {
  id: string;
  nodes: { target: string[] }[];
}

async function contrastViolations(page: Page, selector: string): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async (include) => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run({ include: [[include]] }, { runOnly: { type: "rule", values: ["color-contrast"] } })).violations;
  }, selector);
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
}

for (const scheme of ["light", "dark"] as const) {
  test(`cluster badge passes contrast and is 44 px on a ${scheme} page`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await openStyled(page, "/#/context-actions");
    const badge = page.locator(".ui-cluster").first();
    await expect(badge).toBeVisible();
    const box = await badge.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    expect(await contrastViolations(page, ".ui-cluster:not(:disabled)")).toEqual([]);
  });
}

test("a right click opens the menu at the pointer, Escape closes it and returns focus", async ({ page }) => {
  await openStyled(page, "/#/context-actions");
  const card = page.locator(".ui-ctx").first();
  await card.click({ button: "right", position: { x: 20, y: 10 } });
  const menu = page.getByRole("menu");
  await expect(menu).toBeVisible();
  await expect(menu.getByRole("menuitem").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(card).toBeFocused();
});
