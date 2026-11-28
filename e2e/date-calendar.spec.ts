// UiDateField's month grid (prop `calendar`) in a real browser: the open dialog passes axe in light and dark (colour
// contrast of today, the chosen day and the days outside min/max needs computed colours, which jsdom lacks), the keys
// move real focus, and at phone width the dialog stays inside the viewport with 44 px days.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

async function dialogViolations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run({ include: [["[role=dialog].ui-calendar"]] }, {})).violations;
  });
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} <${node.html.slice(0, 90)}>`));
}

async function openCalendar(page: Page): Promise<void> {
  await openStyled(page, "/#/date-color-fields");
  await page.getByRole("button", { name: "Choose a date" }).click();
  await expect(page.getByRole("dialog", { name: "Choose a date" })).toBeVisible();
}

for (const theme of ["light", "dark"] as const) {
  test(`the open calendar passes axe, ${theme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openStyled(page, "/#/date-color-fields");
    if (theme === "dark") {
      await page.getByLabel("Dark theme").check({ force: true });
      await expect(page.locator(".v-theme--dark").first()).toBeAttached();
    }
    await page.getByRole("button", { name: "Choose a date" }).click();
    await expect(page.getByRole("dialog", { name: "Choose a date" })).toBeVisible();
    expect(await dialogViolations(page)).toEqual([]);
  });
}

test("keys move focus by day and month, Enter picks and Escape returns focus", async ({ page }) => {
  await openCalendar(page);
  // The demo's day is 2026-09-28.
  await expect(page.locator('[data-day="2026-09-28"]')).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('[data-day="2026-09-29"]')).toBeFocused();
  await page.keyboard.press("PageDown");
  await expect(page.locator(".ui-calendar__title")).toHaveText("October 2026");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose a date" })).toBeFocused();
  await expect(page.locator('p[role="status"]', { hasText: "2026-10-29" })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Choose a date" })).toBeFocused();
});

test("the adjacent months' days fill the grid's edges, muted", async ({ page }, info) => {
  await openCalendar(page);
  // September 2026 starts on a Tuesday: 31 August fills the first cell, muted but readable (the axe tests above check
  // its contrast).
  const before = page.locator('[data-adjacent="2026-08-31"]');
  await expect(before).toHaveText("31");
  const [muted, own] = await Promise.all([before, page.locator('[data-day="2026-09-01"]')].map(async (cell) => cell.evaluate((el) => getComputedStyle(el).color)));
  expect(muted).not.toBe(own);
  await info.attach("open calendar", { body: await page.screenshot(), contentType: "image/png" });
});

// B-261127-date-grid-placement: the panel opens in the top layer at the input box, flips up near the window bottom and
// is never cut off by a clipping parent.
async function expectInViewport(page: Page): Promise<void> {
  const box = await page.getByRole("dialog", { name: "Choose a date" }).boundingBox();
  const view = page.viewportSize();
  expect(box).not.toBeNull();
  expect(view).not.toBeNull();
  if (box === null || view === null) return;
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
}

test("near the bottom of a small window the panel flips up and is fully visible", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 560 });
  await openStyled(page, "/#/date-color-fields");
  const opener = page.getByRole("button", { name: "Choose a date" });
  await opener.evaluate((button) => {
    button.scrollIntoView({ block: "end" });
  });
  const before = await opener.boundingBox();
  await opener.click();
  await expect(page.getByRole("dialog", { name: "Choose a date" })).toBeVisible();
  await expect(page.locator('[data-day="2026-09-28"]')).toBeFocused();
  await expectInViewport(page);
  // Visible because it flipped up, not because focusing a day scrolled the page: the field has not moved.
  const after = await opener.boundingBox();
  const panel = await page.getByRole("dialog", { name: "Choose a date" }).boundingBox();
  const box = await page.locator(".ui-datefield--calendar .ui-field__box").first().boundingBox();
  expect(after?.y).toBe(before?.y);
  expect(panel).not.toBeNull();
  expect(box).not.toBeNull();
  if (panel !== null && box !== null) expect(panel.y + panel.height).toBeLessThanOrEqual(box.y);
  // September 2026 has five week rows, August six: the taller panel is placed again and still ends above the box.
  await page.keyboard.press("PageUp");
  await expect(page.locator(".ui-calendar__grid tbody tr")).toHaveCount(6);
  await expect(async () => {
    const taller = await page.getByRole("dialog", { name: "Choose a date" }).boundingBox();
    expect(taller).not.toBeNull();
    expect(box).not.toBeNull();
    if (taller !== null && box !== null) {
      expect(taller.height).toBeGreaterThan(panel?.height ?? 0);
      expect(taller.y + taller.height).toBeLessThanOrEqual(box.y);
    }
  }).toPass();
  await page.keyboard.press("PageDown");
  const day = page.locator('[data-day="2026-09-15"]');
  await day.click();
  await expect(page.locator('p[role="status"]', { hasText: "2026-09-15" })).toBeVisible();
});

test("inside a dialog body with overflow hidden the panel is fully visible", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await openStyled(page, "/#/date-color-fields");
  await page.getByRole("button", { name: "Pick a day in a dialog" }).click();
  const modal = page.locator("dialog.demo-date-dialog");
  await expect(modal).toBeVisible();
  await modal.getByRole("button", { name: "Choose a date" }).click();
  const panel = page.getByRole("dialog", { name: "Choose a date" });
  await expect(panel).toBeVisible();
  await expectInViewport(page);
  // The clipping body would cut the panel at its own bottom edge; the day must be the topmost element at its centre.
  const day = panel.locator('[data-day="2026-09-30"]');
  const hit = await day.evaluate((cell) => {
    const rect = cell.getBoundingClientRect();
    return document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2) === cell;
  });
  expect(hit).toBe(true);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(modal).toBeVisible();
});

test("with a hint shown, the panel's top edge sits at the input box's bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 1000 });
  await openStyled(page, "/#/date-color-fields");
  const field = page.locator(".ui-datefield").filter({ hasText: "The grid opens under the box." });
  await expect(field.locator(".ui-field__hint, [id$='-hint']").first()).toBeVisible();
  // Room below must not depend on the demo's chrome above the field (Vuetify 4 has taller headings): bring the field
  // to the top, so the panel's own rule (open below when it fits) is what this test sees.
  await field.evaluate((element) => {
    element.scrollIntoView({ block: "start" });
  });
  await field.getByRole("button", { name: "Choose a date" }).click();
  await expect(page.getByRole("dialog", { name: "Choose a date" })).toBeVisible();
  const box = await field.locator(".ui-field__box").boundingBox();
  const panel = await page.getByRole("dialog", { name: "Choose a date" }).boundingBox();
  expect(box).not.toBeNull();
  expect(panel).not.toBeNull();
  if (box === null || panel === null) return;
  const gap = panel.y - (box.y + box.height);
  expect(gap).toBeGreaterThanOrEqual(0);
  expect(gap).toBeLessThanOrEqual(6);
});

test("360 px: the dialog stays inside the viewport and its days are 44 px", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await openCalendar(page);
  const box = await page.getByRole("dialog").boundingBox();
  expect(box).not.toBeNull();
  if (box !== null) {
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(360);
  }
  const day = await page.locator('[data-day="2026-09-28"]').boundingBox();
  expect(day?.width).toBeGreaterThanOrEqual(44);
  expect(day?.height).toBeGreaterThanOrEqual(44);
});
