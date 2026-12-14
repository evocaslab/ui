// The map picker and the address search in a real browser: click and keyboard picking, both themes, and no tile
// request that leaves the machine.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled, switchToDark } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Axe colour contrast over the picker (jsdom cannot compute colours). */
async function contrast(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: { id: string; nodes: { html: string; any: { message: string }[] }[] }[] }> } }).axe; // reason: axe-core's global, injected above
    const found = (await axe.run({ include: [[".ui-picker"]] }, { runOnly: { type: "rule", values: ["color-contrast"] } })).violations;
    return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.html.slice(0, 90)} ${node.any.map((check) => check.message).join(" ")}`));
  });
}

test("map-picker sets a point by click and by keyboard, in light and dark, fetching nothing", async ({ page }) => {
  const outside: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol !== "data:" && url.hostname !== "localhost" && url.hostname !== "127.0.0.1") outside.push(request.url());
  });
  await openStyled(page, "/#/map-picker");
  const picker = page.locator(".ui-picker");
  const map = picker.getByRole("application", { name: "Delivery point" });
  const chosen = picker.getByRole("status");
  await expect(chosen).toHaveText("No point set yet.");

  await map.click({ position: { x: 120, y: 80 } });
  await expect(chosen).toContainText("Point set:");
  const clicked = await chosen.textContent();
  await expect(picker.locator(".ui-map__pin")).toBeVisible();

  await map.focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(picker.locator(".ui-map__cross")).toBeVisible();
  await page.keyboard.press("Enter");
  // The middle of the view, to the pixel the map's size rounds to.
  await expect(chosen).toHaveText(/^Point set: 50\.450\d\d, 30\.523\d\d$/);
  await expect(chosen).not.toHaveText(clicked ?? "");
  const middle = await chosen.textContent();
  await page.keyboard.press("ArrowRight");
  // Leaflet pans with an animation: press until the new middle is read.
  await expect(async () => {
    await page.keyboard.press("Enter");
    await expect(chosen).not.toHaveText(middle ?? "", { timeout: 200 });
  }).toPass();

  expect(await contrast(page)).toEqual([]);

  // The demo fades its text colour when the theme changes: axe must not read it halfway.
  await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
  await switchToDark(page);
  await expect(picker.locator(".ui-map")).toHaveClass(/ui-map--dim/);
  await expect(picker.locator(".leaflet-tile-pane")).toHaveCSS("filter", /invert/);
  expect(await contrast(page)).toEqual([]);
  expect(outside).toEqual([]);
});

test("address-search takes a result by keyboard", async ({ page }) => {
  await openStyled(page, "/#/address-search");
  const input = page.getByRole("combobox", { name: "Address" });
  await input.fill("station");
  await expect(page.getByRole("option")).toHaveCount(2);
  await input.press("ArrowDown");
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(input).toHaveValue("12 Station Road");
  await expect(page.getByText("Chosen: 12 Station Road (50.452, 30.514)")).toBeVisible();
});
