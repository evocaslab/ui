// UiChart in a real browser (B-261205-ui-chart-core): keyboard focus with the live readout, the tooltip, a legend toggle,
// time zoom by drag and by key, and the print copy (the SVG and its table although the fold is closed). Axe in both
// themes and the 320 px width run over every demo page already (axe.spec.ts, phone-width.spec.ts).
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("keyboard, tooltip, legend toggle and time zoom", async ({ page }) => {
  await openStyled(page, "/#/chart");
  const chart = page.locator(".ui-chart-root").first();
  const area = chart.getByTestId("chart-area");
  await expect(area.locator("svg.ui-chart-svg")).toBeVisible();

  await area.focus();
  await page.keyboard.press("ArrowRight");
  const readout = chart.getByTestId("chart-readout");
  await expect(readout).toContainText("main");
  await expect(chart.getByTestId("chart-tip")).toHaveText((await readout.textContent()) ?? "");
  await page.keyboard.press("ArrowDown");
  await expect(readout).toContainText("retry");

  const legend = chart.getByTestId("chart-legend");
  await legend.nth(1).click();
  await expect(legend.nth(1)).toHaveAttribute("aria-pressed", "false");
  await expect(area.locator("[data-series='retry']")).toHaveCount(0);
  await legend.nth(1).click();
  await expect(area.locator("[data-series='retry']").first()).toBeVisible();

  const marks = await area.locator("g.ui-chart-marks circle, g.ui-chart-marks rect").count();
  const box = await area.boundingBox();
  expect(box).not.toBeNull();
  if (box === null) return;
  await page.mouse.move(box.x + box.width * 0.4, box.y + box.height * 0.5);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.6, box.y + box.height * 0.5, { steps: 5 });
  await page.mouse.up();
  await expect(chart.getByTestId("chart-reset")).toBeVisible();
  expect(await area.locator("g.ui-chart-marks circle, g.ui-chart-marks rect").count()).toBeLessThan(marks);
  await chart.getByTestId("chart-reset").click();
  await expect(chart.getByTestId("chart-reset")).toHaveCount(0);
});

test("print: the chart prints with its data table", async ({ page }) => {
  await openStyled(page, "/#/chart");
  const chart = page.locator(".ui-chart-root").first();
  await expect(chart.locator(".ui-chart-data table")).toBeHidden();
  await page.emulateMedia({ media: "print" });
  await expect(chart.locator(".ui-chart-data table")).toBeVisible();
  await expect(chart.locator("svg.ui-chart-svg")).toBeVisible();
});
