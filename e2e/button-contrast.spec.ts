// The primary button's text under the pointer and while it works, in a real browser: jsdom cannot compute `color-mix()` or
// a relative colour. The hover fill used to move toward the text (3.7:1 in light). The arithmetic over every theme preset is in
// tests/buttonContrast.test.ts.
import { createRequire } from "node:module";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface Found {
  violations: { nodes: { html: string; failureSummary?: string }[] }[];
  passes: { nodes: unknown[] }[];
}

/** Axe colour-contrast on the one button: what fails, and how many texts it could measure. */
async function contrast(page: Page, button: Locator): Promise<{ failed: string[]; measured: number }> {
  await page.addScriptTag({ path: axePath });
  const found = await button.evaluate(async (element) => {
    const axe = (window as unknown as { axe: { run: (context: Element, options: object) => Promise<Found> } }).axe; // reason: axe-core's global, injected above
    return axe.run(element, { runOnly: { type: "rule", values: ["color-contrast"] } });
  });
  return { failed: found.violations.flatMap((one) => one.nodes.map((node) => node.failureSummary ?? node.html)), measured: found.passes.flatMap((one) => one.nodes).length };
}

for (const theme of ["light", "dark"] as const) {
  test(`primary button text passes contrast under the pointer, in focus and while busy: ${theme}`, async ({ page }) => {
    await openStyled(page, "/#/action-buttons");
    if (theme === "dark") await switchToDark(page);
    const button = page.locator(".ui-action--primary").first();
    const fill = (): Promise<string> => button.evaluate((element) => getComputedStyle(element).backgroundColor);
    const rest = await fill();
    await button.hover();
    expect(await fill()).not.toBe(rest);
    expect(await contrast(page, button)).toEqual({ failed: [], measured: 1 });
    await button.focus();
    expect(await contrast(page, button)).toEqual({ failed: [], measured: 1 });
    await button.click();
    await expect(button).toHaveAttribute("aria-busy", "true");
    await expect(button).toBeFocused();
    await expect(button).toHaveCSS("opacity", "1");
  });
}
