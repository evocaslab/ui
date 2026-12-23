// B-261205-ui-static-layer-rest: the framework-free page `demo/static-layer.html` (docs/static-layer.md) in a real
// browser: axe in both themes, 320 px, script off, print and forced colours. The built demo does not serve this page,
// so the files are fulfilled from disk on a fake origin (a real http origin, so `localStorage` works).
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

/** Serve a `demo/static-*.html` page and its `../src/static/*` links from the repo, nothing else. */
async function openStatic(page: Page, name = "static-layer.html"): Promise<void> {
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = path === `/${name}` ? resolve(root, `demo/${name}`) : resolve(root, `.${path}`);
    const type = TYPES[file.slice(file.lastIndexOf("."))];
    if (type === undefined || !file.startsWith(root) || (!path.startsWith("/src/static/") && path !== `/${name}`)) {
      await route.fulfill({ status: 404, body: "not found" });
      return;
    }
    await route.fulfill({ status: 200, contentType: type, body: readFileSync(file) });
  });
  await page.goto(`${ORIGIN}/${name}`);
}

/** Every axe violation on the page (the page-level `region` rule is off: the page is a fragment of a kit demo). */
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
  test(`static layer passes axe in the ${theme} theme`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openStatic(page);
    await page.locator(`ui-theme-switch input[value="${theme}"]`).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    expect(await violations(page)).toEqual([]);
  });
}

test("static layer has no horizontal scroll at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openStatic(page);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
});

test.describe("script off", () => {
  test.use({ javaScriptEnabled: false });

  test("the radios work as plain inputs and the copy button stays hidden", async ({ page }) => {
    await openStatic(page);
    await expect(page.locator('ui-theme-switch input[value="dark"]')).toBeAttached();
    await page.locator('ui-theme-switch label:has(input[value="dark"])').click();
    await expect(page.locator('ui-theme-switch input[value="dark"]')).toBeChecked();
    await expect(page.locator("ui-copy")).toBeHidden();
  });
});

test("ui-about opens a modal dialog that passes axe, and Escape closes it", async ({ page }) => {
  await openStatic(page);
  const dialog = page.locator("ui-about dialog");
  await expect(dialog).toBeHidden();
  await page.locator("ui-about button[data-open]").click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.locator("ui-about button[data-open]").click();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test.describe("ui-about without script", () => {
  test.use({ javaScriptEnabled: false });

  test("the dialog's content shows inline and the opener is hidden", async ({ page }) => {
    await openStatic(page);
    await expect(page.locator("ui-about dialog h3")).toBeVisible();
    await expect(page.locator("ui-about button[data-open]")).toBeHidden();
  });
});

test.describe("ui-chart", () => {
  test("script on: keys, tooltip, legend toggle and time zoom", async ({ page }) => {
    await openStatic(page);
    const area = page.locator("ui-chart .ui-chart-area");
    await expect(area).toBeVisible();
    await area.focus();
    await page.keyboard.press("ArrowRight");
    const readout = page.locator("ui-chart .ui-chart-readout");
    await expect(readout).not.toHaveText("");
    const first = await readout.textContent();
    await page.keyboard.press("ArrowRight");
    await expect(readout).not.toHaveText(first ?? "");
    await expect(page.locator("ui-chart .ui-chart-tip")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(readout).toHaveText("");

    const legend = page.locator("ui-chart .ui-chart__btn[aria-pressed]").first();
    await expect(legend).toHaveAttribute("aria-pressed", "true");
    const marks = await page.locator("ui-chart svg [data-series]").count();
    await legend.click();
    await expect(legend).toHaveAttribute("aria-pressed", "false");
    expect(await page.locator("ui-chart svg [data-series]").count()).toBeLessThan(marks);
    await legend.click();

    const zoomOut = page.getByRole("button", { name: "Zoom out" });
    await expect(zoomOut).toBeDisabled();
    await area.focus();
    await page.keyboard.press("+");
    await expect(zoomOut).toBeEnabled();
    await zoomOut.click();
    await expect(zoomOut).toBeDisabled();
  });

  test("hover shows the tooltip", async ({ page }) => {
    await openStatic(page);
    await page.locator("ui-chart .ui-chart-area").scrollIntoViewIfNeeded();
    const box = await page.locator("ui-chart .ui-chart-area").boundingBox();
    if (box === null) throw new Error("no chart area");
    // The nearest mark within 24 px: sweep a grid of 24 px steps until one is near enough.
    const tip = page.locator("ui-chart .ui-chart-tip");
    for (let y = 24; y < box.height && !(await tip.isVisible()); y += 24) {
      for (let x = 24; x < box.width && !(await tip.isVisible()); x += 24) await page.mouse.move(box.x + x, box.y + y);
    }
    await expect(page.locator("ui-chart .ui-chart-tip")).toBeVisible();
  });

  test.describe("script off", () => {
    test.use({ javaScriptEnabled: false });

    test("the SVG and the table are there, with the table open to read", async ({ page }) => {
      await openStatic(page);
      await expect(page.locator("ui-chart svg").first()).toBeVisible();
      await expect(page.locator("ui-chart .ui-chart-area")).toHaveCount(0);
      await page.locator("ui-chart summary").click();
      await expect(page.locator("ui-chart table")).toBeVisible();
    });
  });

  test("print shows the table without the buttons", async ({ page }) => {
    await openStatic(page);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("ui-chart table")).toBeVisible();
    await expect(page.locator("ui-chart .ui-chart__tools")).toBeHidden();
  });
});

test.describe("ui-appearance under a strict CSP", () => {
  const PAGE = "static-appearance.html";

  test("a choice survives a reload, passes axe, fits 320 px, and Reset returns to the system", async ({ page }) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    await page.setViewportSize({ width: 320, height: 640 });
    await openStatic(page, PAGE);
    const html = page.locator("html");
    await page.getByLabel("Dark").check();
    await page.getByLabel("Strong").check();
    await page.getByLabel("Font size").selectOption("1.25");
    await page.getByLabel("Reduce motion").check();
    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "dark");
    await expect(html).toHaveAttribute("data-contrast", "strong");
    await expect(html).toHaveAttribute("data-motion", "reduce");
    await expect(html).toHaveCSS("font-size", "20px");
    await expect(page.getByLabel("Dark")).toBeChecked();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    expect(errors).toEqual([]);
    expect(await violations(page)).toEqual([]);
    await page.getByRole("button", { name: "Reset" }).click();
    await expect(html).toHaveCSS("font-size", "16px");
    await expect(html).toHaveAttribute("data-theme", "light");
  });

  test.describe("script off", () => {
    test.use({ javaScriptEnabled: false });

    test("the control is hidden and the page reads", async ({ page }) => {
      await openStatic(page, PAGE);
      await expect(page.locator("ui-appearance")).toBeHidden();
      await expect(page.getByRole("heading", { name: "Appearance" })).toBeVisible();
    });
  });
});

test("print hides both elements", async ({ page }) => {
  await openStatic(page);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("ui-theme-switch")).toBeHidden();
  await expect(page.locator("ui-copy")).toBeHidden();
});

test("forced colours paint the checked segment with SelectedItem", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });
  await openStatic(page);
  const selected = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "forced-color-adjust: none; background: SelectedItem";
    document.body.append(probe);
    const colour = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return colour;
  });
  const checked = page.locator("ui-theme-switch label:has(input:checked)");
  await expect(checked).toHaveCSS("background-color", selected);
  await expect(page.locator("ui-theme-switch label:not(:has(input:checked))").first()).not.toHaveCSS("background-color", selected);
});

// A pixel baseline of the page in both themes (B-261205-ui-static-layer-rest); the font is pinned like visual.spec.ts.
for (const theme of ["light", "dark"] as const) {
  test(`static layer matches the ${theme} baseline`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await openStatic(page);
    await page.locator(`ui-theme-switch input[value="${theme}"]`).check();
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page).toHaveScreenshot(`static-layer-${theme}.png`, {
      animations: "disabled",
      caret: "hide",
      fullPage: true,
      maxDiffPixelRatio: 0.01,
      stylePath: resolve(root, "e2e/visual.css"),
    });
  });
}
