// `demo/static-diagram.html`: two Atlas drawings inside `<ui-diagram>` under a strict CSP, in a real browser. The built
// demo does not serve this page, so the files are fulfilled from disk on a fake origin (as static-layer.spec.ts does).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

const ORIGIN = "http://static.test";
const PAGE = "static-diagram.html";
const root = process.cwd();
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const TYPES: Record<string, string> = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Open the page; with `script: false` the diagram script never arrives. Returns the CSP and script errors. */
async function open(page: Page, script = true): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error" && (script || !message.text().includes("404"))) errors.push(message.text());
  });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = path === `/${PAGE}` ? resolve(root, `demo/${PAGE}`) : resolve(root, `.${path}`);
    const type = TYPES[file.slice(file.lastIndexOf("."))];
    const allowed = path === `/${PAGE}` || (path.startsWith("/src/static/") && (script || !path.endsWith(".js")));
    if (type === undefined || !file.startsWith(root) || !allowed) {
      await route.fulfill({ status: 404, body: "not found" });
      return;
    }
    await route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/${PAGE}`);
  return errors;
}

async function violations(page: Page): Promise<string[]> {
  // Evaluated, not added as a tag: a page with a strict CSP refuses an inline script.
  await page.evaluate(readFileSync(axePath, "utf8"));
  const found = await page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (context: object, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    return (await axe.run(document, { rules: { region: { enabled: false } } })).violations;
  });
  return found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")} <${node.html.slice(0, 90)}>`));
}

for (const theme of ["light", "dark"] as const) {
  test(`static diagrams pass axe in the ${theme} theme, under the CSP`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    const errors = await open(page);
    await page.locator('#library [data-id="lib.web"]').focus();
    expect(await violations(page)).toEqual([]);
    expect(errors).toEqual([]);
  });
}

test("hover lights the path, a click pins it and Escape clears, each diagram on its own", async ({ page }) => {
  await open(page);
  const web = page.locator('#library [data-id="lib.web"]');
  const status = page.locator("#library .ui-dg-status");
  await web.hover();
  await expect(status).toContainText("Library web app:");
  await expect(page.locator("#library .ui-dg-tip")).toContainText("members search the catalog");
  await web.click();
  await expect(web).toHaveAttribute("aria-pressed", "true");
  await page.mouse.move(0, 0);
  await expect(page.locator("#library .ui-dg-edge.ui-dg-down").first()).toBeAttached();
  await expect(page.locator("#retire-flow .ui-dg-dim")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(web).toHaveAttribute("aria-pressed", "false");
});

test("arrow keys walk, the step buttons step, and the zoom keys zoom and reset", async ({ page }) => {
  await open(page);
  const start = page.locator('#retire-flow [data-n="r.start"]');
  await start.focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator('#retire-flow [data-n="r.wait"]')).toBeFocused();
  await page.locator('#retire-flow button[data-dg="next"]').click();
  await expect(page.locator("#retire-flow .ui-dg-status")).toContainText("Step 1 of");
  const host = page.locator("#retire-flow");
  await page.locator('#retire-flow [data-n="r.start"]').focus();
  await page.keyboard.press("+");
  await expect(host).toHaveAttribute("data-zoom", "125");
  await page.keyboard.press("0");
  await expect(host).toHaveAttribute("data-zoom", "100");
  await page.keyboard.press("f");
  await expect(page.locator('#retire-flow button[data-dg="fit"]')).toHaveAttribute("aria-pressed", "true");
});

test("dragging a zoomed picture pans it and does not pin", async ({ page }) => {
  await open(page);
  await page.locator('#library button[data-dg="zoom-in"]').click();
  const svg = page.locator("#library svg[data-atlas]");
  const before = await svg.evaluate((el) => (el as SVGElement).style.transform); // reason: the picture is an SVG element
  const box = await page.locator("#library .ui-dg-view").boundingBox();
  if (box === null) throw new Error("no view");
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  expect(await svg.evaluate((el) => (el as SVGElement).style.transform)).not.toBe(before); // reason: as above
  await expect(page.locator('#library [aria-pressed="true"][data-id]')).toHaveCount(0);
});

test("without the script the pictures are whole and pass axe", async ({ page }) => {
  const errors = await open(page, false);
  await expect(page.locator("#library svg[data-atlas]")).toBeVisible();
  await expect(page.locator("#retire-flow svg[data-atlas]")).toBeVisible();
  await expect(page.locator(".ui-dg-bar")).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  expect(errors).toEqual([]);
});

test("print drops the zoom, the dimming and the controls", async ({ page }) => {
  await open(page);
  await page.locator('#library [data-id="lib.web"]').click();
  await page.locator('#library button[data-dg="zoom-in"]').click();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#library .ui-dg-bar")).toBeHidden();
  await expect(page.locator("#library svg[data-atlas]")).toHaveCSS("transform", "none");
  await expect(page.locator("#library .ui-dg-node").first()).toHaveCSS("opacity", "1");
});

test("static diagrams do not scroll sideways at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});
