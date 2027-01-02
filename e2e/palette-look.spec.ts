// The command palette's icons and its search field's one focus frame: both need a real browser (layout, computed
// colours, forced colours).
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

async function openPalette(page: Page): Promise<void> {
  await openStyled(page, "/#/command-palette");
  await page.getByRole("button", { name: "Open palette" }).first().click();
  await expect(page.getByRole("combobox")).toBeFocused();
}

test("rows with and without an icon line up, the icon takes its colour, and axe passes", async ({ page }) => {
  await openPalette(page);
  const rows = page.getByRole("dialog").getByRole("option");
  const lefts = await rows.evaluateAll((found) => found.map((row) => Math.round(row.querySelector(".ui-palette__label")?.getBoundingClientRect().left ?? -1)));
  expect(new Set(lefts).size).toBe(1);
  const icons = page.getByRole("dialog").locator(".ui-palette__icon");
  await expect(icons.first()).toBeVisible();
  expect(await icons.count()).toBeLessThan(await rows.count());
  const coloured = page.getByRole("dialog").locator('.ui-palette__icon[data-color="blue"]').first();
  await expect(coloured).toHaveCSS("color", "rgb(29, 78, 216)");
  // The icon sits inside its row, before the label, and centred on it.
  const placed = await icons.evaluateAll((found) =>
    found.every((icon) => {
      const row = icon.closest(".ui-palette__option")?.getBoundingClientRect();
      const label = icon.closest(".ui-palette__option")?.querySelector(".ui-palette__label")?.getBoundingClientRect();
      const box = icon.getBoundingClientRect();
      if (row === undefined || label === undefined) return false;
      return box.left >= row.left && box.right <= label.left && Math.abs(box.top + box.height / 2 - (row.top + row.height / 2)) <= 1;
    }),
  );
  expect(placed).toBe(true);
  await page.addScriptTag({ path: axePath });
  const violations = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object) => Promise<{ violations: { id: string }[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run({ include: [['[role="dialog"]']] })).violations.map((violation) => violation.id);
  });
  expect(violations).toEqual([]);
});

for (const forcedColors of ["none", "active"] as const) {
  test(`the focused search field shows one frame (forced colours: ${forcedColors})`, async ({ page }) => {
    await page.emulateMedia({ forcedColors });
    await openPalette(page);
    const frame = await page.getByRole("combobox").evaluate((input) => {
      const style = getComputedStyle(input);
      return { outline: style.outlineStyle, width: Number.parseFloat(style.outlineWidth), offset: Number.parseFloat(style.outlineOffset), border: Number.parseFloat(style.borderTopWidth), shadow: style.boxShadow };
    });
    expect(frame.outline).toBe("solid");
    expect(frame.shadow).toBe("none");
    // The ring lies over the border: it starts at or inside the border's inner edge and reaches past its outer one.
    expect(frame.offset).toBeLessThanOrEqual(-frame.border);
    expect(frame.offset + frame.width).toBeGreaterThanOrEqual(0);
  });
}

// TEMPORARY: takes a picture from CI (no baseline); removed in the next commit.
test("probe picture of the palette", async ({ page }) => {
  await openPalette(page);
  await expect(page).toHaveScreenshot("probe-palette.png");
});

test("End and Home highlight the last and first row, and the list scrolls to it", async ({ page }) => {
  await openPalette(page);
  const rows = page.getByRole("dialog").getByRole("option");
  await page.keyboard.press("End");
  await expect(rows.last()).toHaveAttribute("aria-selected", "true");
  await expect(rows.last()).toBeInViewport({ ratio: 0.95 });
  await page.keyboard.press("Home");
  await expect(rows.first()).toHaveAttribute("aria-selected", "true");
  // Not 1: the scroll lands on a fraction of a pixel.
  await expect(rows.first()).toBeInViewport({ ratio: 0.95 });
});
