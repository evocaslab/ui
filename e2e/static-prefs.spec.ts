// B-261124-offline-html-user-preferences: `demo/static-prefs.html` (docs/static-layer.md) in a real browser: the "Display"
// popover at 390 and 360 px in both themes (axe, no horizontal scroll), keyboard, stored choices after a reload, CSP, a
// file:// load and script off. The built demo does not serve this page, so its files are fulfilled from disk.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { expect, test, type Page } from "@playwright/test";

const ORIGIN = "http://static.test";
const root = process.cwd();
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

interface Violation {
  id: string;
  nodes: { target: string[] }[];
}

/** Serve `/static-prefs.*` from `demo/` and `/src/static/*` from the repo, nothing else. */
async function openPrefs(page: Page): Promise<string[]> {
  const foreign: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== ORIGIN && !request.url().startsWith("data:")) foreign.push(request.url());
  });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const own = path.startsWith("/static-prefs.");
    const file = own ? resolve(root, `demo${path}`) : resolve(root, `.${path}`);
    const type = TYPES[file.slice(file.lastIndexOf("."))];
    if (type === undefined || !file.startsWith(root) || (!own && !path.startsWith("/src/static/"))) {
      await route.fulfill({ status: 404, body: "not found" });
      return;
    }
    await route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/static-prefs.html`);
  return foreign;
}

async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run(document, { rules: { region: { enabled: false } } })).violations;
  });
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`));
}

const overflow = (page: Page): Promise<number> => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const whenCell = (page: Page) => page.locator("tbody time").first();

// axe is injected as an inline script, which the page's own CSP rightly blocks; the CSP itself is checked below.
test.describe("axe", () => {
  test.use({ bypassCSP: true });
  for (const width of [390, 360]) {
    for (const theme of ["light", "dark"] as const) {
      test(`the open popover fits ${String(width)} px and passes axe in the ${theme} theme`, async ({ page }) => {
        await page.setViewportSize({ width, height: 640 });
        await page.emulateMedia({ colorScheme: theme });
        await openPrefs(page);
        await page.getByRole("button", { name: "Display" }).click();
        const panel = page.locator("#display-panel");
        await expect(panel).toBeVisible();
        await panel.locator(`ui-theme-switch input[value="${theme}"]`).check();
        await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
        const box = await panel.boundingBox();
        expect(box?.x).toBeGreaterThanOrEqual(0);
        expect((box?.x ?? 0) + (box?.width ?? 0)).toBeLessThanOrEqual(width);
        expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(640);
        expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
        expect(await overflow(page)).toBeLessThanOrEqual(0);
        expect(await violations(page)).toEqual([]);
      });
    }
  }
});

test("keyboard: open, choose, Escape back to the button; the choice survives a reload; no CSP violation", async ({ page }) => {
  const csp: string[] = [];
  await page.exposeFunction("reportCsp", (what: string) => csp.push(what));
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => void (window as unknown as { reportCsp: (s: string) => void }).reportCsp(`${e.violatedDirective} ${e.blockedURI}`)); // reason: the exposed function above
  });
  const foreign = await openPrefs(page);
  await expect(whenCell(page)).toHaveText("19 Dec 2026, 14:05");
  const opener = page.getByRole("button", { name: "Display" });
  await opener.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("radio", { name: "24-hour" })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(whenCell(page)).toHaveText("19 Dec 2026, 2:05 pm");
  await page.keyboard.press("Tab");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("html")).toHaveAttribute("data-density", "compact");
  await page.keyboard.press("Escape");
  await expect(page.locator("#display-panel")).toBeHidden();
  await expect(opener).toBeFocused();

  await page.reload();
  await expect(whenCell(page)).toHaveText("19 Dec 2026, 2:05 pm");
  await expect(page.locator("html")).toHaveAttribute("data-density", "compact");
  await opener.click();
  await page.getByRole("button", { name: "Українська" }).click();
  await expect(page.locator("tbody time").nth(1)).toContainText("груд.");
  expect(csp).toEqual([]);
  expect(foreign).toEqual([]);
});

test("density changes the row spacing and reduced motion stops a transition", async ({ page }) => {
  await openPrefs(page);
  const cell = page.locator("tbody td").first();
  const height = async (): Promise<number> => (await cell.boundingBox())?.height ?? 0;
  const normal = await height();
  await page.getByRole("button", { name: "Display" }).click();
  await page.getByRole("radio", { name: "Compact" }).check();
  expect(await height()).toBeLessThan(normal);
  await page.getByRole("radio", { name: "Comfortable" }).check();
  expect(await height()).toBeGreaterThan(normal);
  const duration = (): Promise<string> =>
    cell.evaluate((el) => {
      el.style.transition = "opacity 1s";
      return getComputedStyle(el).transitionDuration;
    });
  await page.emulateMedia({ reducedMotion: "reduce" });
  expect(await duration()).toBe("0s");
  await page.getByRole("radio", { name: "Full" }).check();
  expect(await duration()).toBe("1s");
  await page.getByRole("radio", { name: "Reduce" }).check();
  await page.emulateMedia({ reducedMotion: "no-preference" });
  expect(await duration()).toBe("0s");
});

test("works from a file:// address under its own CSP", async ({ page }) => {
  // A browser server in another container (scripts/quality/pw-image.sh) cannot open this checkout's files; CI runs the
  // browser beside them, and so does a plain `pnpm exec playwright test`.
  test.skip(process.env.PW_TEST_CONNECT_WS_ENDPOINT !== undefined, "the browser cannot read the checkout");
  await page.goto(pathToFileURL(resolve(root, "demo/static-prefs.html")).href);
  await expect(whenCell(page)).toHaveText("19 Dec 2026, 14:05");
  await page.getByRole("button", { name: "Display" }).click();
  await page.getByRole("radio", { name: "12-hour" }).check();
  await page.reload();
  await expect(whenCell(page)).toHaveText("19 Dec 2026, 2:05 pm");
});

test("print leaves the control out", async ({ page }) => {
  await openPrefs(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("ui-display")).toBeHidden();
});

test.describe("script off", () => {
  test.use({ javaScriptEnabled: false });

  test("the control is hidden and the server text shows", async ({ page }) => {
    await openPrefs(page);
    await expect(page.locator("ui-display")).toBeHidden();
    await expect(whenCell(page)).toHaveText("2026-12-19 12:05 UTC");
  });
});
