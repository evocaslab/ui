// B-261210-ui-static-parts-and-live-charts: `demo/static-parts.html` (docs/static-layer.md) in a real browser: axe in both
// themes, 320 px, script off, touch, keyboard, reduced motion, no CSP violation and no request off the origin. The built
// demo does not serve this page, so its files are fulfilled from disk on a fake origin (a real http origin).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

const ORIGIN = "http://static.test";
const root = process.cwd();
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Serve `/static-parts.*` from `demo/` and `/src/static/*` from the repo, nothing else. */
async function openParts(page: Page): Promise<string[]> {
  const foreign: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== ORIGIN && !request.url().startsWith("data:")) foreign.push(request.url());
  });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const own = path.startsWith("/static-parts.");
    const file = own ? resolve(root, `demo${path}`) : resolve(root, `.${path}`);
    const type = TYPES[file.slice(file.lastIndexOf("."))];
    if (type === undefined || !file.startsWith(root) || (!own && !path.startsWith("/src/static/"))) {
      await route.fulfill({ status: 404, body: "not found" });
      return;
    }
    await route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/static-parts.html`);
  return foreign;
}

/** Every axe violation on the page (the page-level `region` rule is off: the page is a fragment of a kit demo). */
async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run(document, { rules: { region: { enabled: false } } })).violations;
  });
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} <${node.html.slice(0, 90)}>`));
}

// axe is injected as an inline script, which the page's own CSP rightly blocks; the CSP itself is checked below.
test.describe("axe", () => {
test.use({ bypassCSP: true });
for (const theme of ["light", "dark"] as const) {
  test(`static parts pass axe in the ${theme} theme (contrast included)`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openParts(page);
    await page.locator(`ui-theme-switch input[value="${theme}"]`).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(await violations(page)).toEqual([]);
    await page.locator("ui-badge button").first().focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(page.locator("ui-badge [role=tooltip]").first()).toBeVisible();
    // The tooltip fades in: axe measures contrast on the settled colours, not mid-fade.
    await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished)));
    expect(await violations(page)).toEqual([]);
  });
}
});

test("no horizontal scroll at 320 px, no CSP violation, no request off the origin", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const csp: string[] = [];
  await page.exposeFunction("reportCsp", (what: string) => csp.push(what));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => void (window as unknown as { reportCsp: (s: string) => void }).reportCsp(`${e.violatedDirective} ${e.blockedURI}`)); // reason: the exposed function above
  });
  const foreign = await openParts(page);
  await expect(page.locator("ui-chart[data-ready]")).toHaveCount(2);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  expect(csp).toEqual([]);
  expect(foreign).toEqual([]);
});

test.describe("script off", () => {
  test.use({ javaScriptEnabled: false });

  test("every card shows, the chips stay hidden and the chart is its SVG and its table", async ({ page }) => {
    await openParts(page);
    await expect(page.locator("#project-list li:visible")).toHaveCount(4);
    await expect(page.locator("ui-chips")).toBeHidden();
    await expect(page.locator("ui-chart svg").first()).toBeVisible();
    await expect(page.locator("ui-chart .ui-chart-ranges").first()).toBeHidden();
    await expect(page.locator("ui-chart table").first()).toBeAttached();
  });
});

test.describe("badge tooltip", () => {
  test("hover shows it, Escape closes it, and leaving brings it back on the next hover", async ({ page }) => {
    await openParts(page);
    const badge = page.locator("ui-badge").first();
    const tip = badge.locator("[role=tooltip]");
    await expect(tip).toBeHidden();
    await badge.hover();
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
    await page.mouse.move(0, 0);
    await badge.hover();
    await expect(tip).toBeVisible();
  });

  test("keyboard focus shows it and Escape closes it", async ({ page }) => {
    await openParts(page);
    const tip = page.locator("ui-badge [role=tooltip]").first();
    await page.locator("ui-badge button").first().focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
  });

  test.describe("touch", () => {
    test.use({ hasTouch: true, isMobile: true });

    test("a tap shows it, a tap elsewhere closes it", async ({ page }) => {
      await openParts(page);
      const tip = page.locator("ui-badge [role=tooltip]").first();
      await page.locator("ui-badge button").first().tap();
      await expect(tip).toBeVisible();
      await page.locator("h1").tap();
      await expect(tip).toBeHidden();
    });
  });
});

test("filter chips show and hide the cards and say how many are shown", async ({ page }) => {
  await openParts(page);
  const status = page.locator("#project-status");
  await expect(status).toHaveText("4 of 4 shown");
  await page.getByRole("button", { name: "App", exact: true }).click();
  await expect(page.locator("#project-list li:visible")).toHaveCount(2);
  await expect(status).toHaveText("2 of 4 shown");
  await page.locator("ui-chips").getByRole("button", { name: "All", exact: true }).click();
  await expect(page.locator("#project-list li:visible")).toHaveCount(4);
});

test("the time-range switch narrows the line chart and All brings it back", async ({ page }) => {
  await openParts(page);
  const chart = page.locator("ui-chart").first();
  const marks = chart.locator("svg circle[data-series]");
  const all = await marks.count();
  await chart.getByRole("button", { name: "Last 30 days" }).click();
  await expect(chart.getByRole("button", { name: "Last 30 days" })).toHaveAttribute("aria-pressed", "true");
  expect(await marks.count()).toBeLessThan(all);
  await chart.getByRole("button", { name: "All", exact: true }).click();
  await expect(marks).toHaveCount(all);
});

test("the chart has a visually hidden text table and no visible fold", async ({ page }) => {
  await openParts(page);
  const table = page.locator("ui-chart").first().locator(".ui-chart-sr table");
  await expect(table).toBeAttached();
  const box = await table.evaluate((el) => (el.parentElement as HTMLElement).getBoundingClientRect().width); // reason: the wrapper is the visually hidden block
  expect(box).toBeLessThanOrEqual(1);
  await expect(page.locator("ui-chart").first().locator("details")).toHaveCount(0);
});

test("a bar lists its month's releases on click and on Enter", async ({ page }) => {
  await openParts(page);
  const chart = page.locator("ui-chart").nth(1);
  const items = page.locator("#release-list li:visible");
  await expect(items).toHaveCount(10);
  await chart.locator("svg rect[data-series]").nth(3).click();
  await expect(items).toHaveCount(3);
  await expect(chart.locator(".ui-chart-readout")).toContainText("2026-11");
  await chart.locator("svg rect[data-series]").nth(3).click();
  await expect(items).toHaveCount(10);
  await chart.locator(".ui-chart-area").focus();
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Enter");
  await expect(chart.locator(".ui-chart-readout")).toContainText("2026-09");
  await expect(items).toHaveCount(2);
});

test.describe("touch chart", () => {
  test.use({ hasTouch: true, isMobile: true });

  test("a tap on a bar shows its value and lists the releases", async ({ page }) => {
    await openParts(page);
    const chart = page.locator("ui-chart").nth(1);
    await chart.locator("svg rect[data-series]").nth(2).tap();
    await expect(chart.locator(".ui-chart-tip")).toBeVisible();
    await expect(page.locator("#release-list li:visible")).toHaveCount(3);
  });
});

test("reduced motion: the tooltip has no animation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await openParts(page);
  const badge = page.locator("ui-badge").first();
  await badge.hover();
  expect(await badge.locator("[role=tooltip]").evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
});
