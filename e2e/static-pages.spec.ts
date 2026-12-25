// B-261225-pages-look-designed-by-default: `demo/static-home.html` and `demo/static-reading.html` (docs/static-layer.md) in a
// real browser: axe with contrast in both themes, 320 px, the contents list at both widths, the skip link, no CSP
// violation and no request off the origin. The built demo does not serve them, so they are fulfilled from disk.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";

const ORIGIN = "http://static.test";
const root = process.cwd();
const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const PAGES = ["static-home", "static-reading"] as const;

interface Violation {
  id: string;
  nodes: { target: string[] }[];
}

/** Serve the two pages and `/src/static/*.css`, nothing else; returns the requests that left the origin or failed. */
async function open(page: Page, name: string): Promise<string[]> {
  const wrong: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).origin !== ORIGIN) wrong.push(request.url());
  });
  page.on("console", (message) => {
    if (message.type() === "error") wrong.push(message.text());
  });
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (/^\/demo\/static-(home|reading)\.html$/u.test(path)) {
      await route.fulfill({ status: 200, contentType: "text/html", body: readFileSync(resolve(root, `.${path}`)) });
    } else if (/^\/src\/static\/[a-z-]+\.css$/u.test(path)) {
      await route.fulfill({ status: 200, contentType: "text/css", body: readFileSync(resolve(root, `.${path}`)) });
    } else {
      await route.fulfill({ status: path === "/favicon.ico" ? 204 : 404, body: "" });
    }
  });
  await page.goto(`${ORIGIN}/demo/${name}.html`);
  return wrong;
}

test.describe("axe", () => {
  // axe is injected as an inline script, which the page's own CSP rightly blocks; the CSP itself is checked below.
  test.use({ bypassCSP: true });
  for (const name of PAGES) {
    for (const theme of ["light", "dark"] as const) {
      test(`${name} passes axe in the ${theme} theme (contrast included)`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await open(page, name);
        await page.addScriptTag({ path: axePath });
        const found = await page.evaluate(async () => {
          const axe = (window as unknown as { axe: { run: (context: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
          return (await axe.run(document)).violations;
        });
        expect(found.flatMap((violation) => violation.nodes.map((node) => `${violation.id}: ${node.target.join(" ")}`))).toEqual([]);
      });
    }
  }
});

for (const name of PAGES) {
  test(`${name} fits 320 px, keeps its CSP and stays on its origin`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    const wrong = await open(page, name);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    expect(wrong).toEqual([]);
  });
}

test("the contents list folds on a phone and stands beside the text on a wide screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await open(page, "static-reading");
  await expect(page.locator("nav.ui-page__toc")).toBeHidden();
  await page.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("details a").first()).toBeVisible();
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(page.locator("details")).toBeHidden();
  const text = await page.locator(".ui-prose").boundingBox();
  const list = await page.locator("nav.ui-page__toc").boundingBox();
  expect(list?.x ?? 0).toBeGreaterThan((text?.x ?? 0) + (text?.width ?? 0));
});

/** A stylesheet with its `@import`s in place, as a bundler emits it. */
function bundled(file: string): string {
  return readFileSync(file, "utf8").replace(/@import "([^"]+)";/gu, (_, target: string) => bundled(resolve(dirname(file), target)));
}

test("the templates' CSS loaded after the buttons' keeps the button variants, and a block works outside a page", async ({ page }) => {
  const sheet = (name: string): string => `<style>${bundled(resolve(root, name))}</style>`;
  await page.setContent(`${sheet("src/spacing.css")}${sheet("src/actions.css")}${sheet("src/pages/pages.css")}
    <body style="color: rgb(0, 0, 0); --ui-danger: rgb(200, 0, 0)">
      <button class="ui-action ui-action--icon">i</button><button class="ui-action ui-action--danger">d</button><button class="ui-action ui-action--handle">h</button>
      <section class="ui-card ui-page__block"><ul class="ui-page__rows"><li>Row</li></ul></section>
    </body>`);
  await expect(page.locator(".ui-action--icon")).toHaveCSS("padding-left", "0px");
  await expect(page.locator(".ui-action--danger")).toHaveCSS("color", "rgb(200, 0, 0)");
  await expect(page.locator(".ui-action--handle")).toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
  await expect(page.locator(".ui-page__rows > li")).toHaveCSS("border-top-width", "1px");
});

test("the skip link is the first stop and shows itself", async ({ page }) => {
  await open(page, "static-home");
  await page.keyboard.press("Tab");
  const skip = page.locator(".ui-site__skip");
  await expect(skip).toBeFocused();
  expect((await skip.boundingBox())?.height ?? 0).toBeGreaterThan(30);
});
