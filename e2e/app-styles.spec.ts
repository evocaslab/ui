// `@evocaslab/ui/layers.css`: an app's element rules in `@layer app-base` paint none of the library's parts, with and
// without Vuetify. The page is demo/app-styles.html, built here; jsdom has no cascade.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";

import { expect, test, type Page } from "@playwright/test";
import vue from "@vitejs/plugin-vue";
import { build } from "vite";

const LAYERS = readFileSync(resolve(process.cwd(), "src/layers.css"), "utf8");
const ORIGIN = "http://app-styles.test";
const TYPES: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

// One worker builds the page once for both tests; one failing does not skip the other.
test.describe.configure({ mode: "default" });
let built = "";
test.beforeAll(async () => {
  built = mkdtempSync(join(tmpdir(), "ui-app-styles-"));
  const demo = resolve(process.cwd(), "demo");
  await build({
    configFile: false,
    root: demo,
    base: "./",
    publicDir: false,
    logLevel: "error",
    plugins: [vue()],
    build: { outDir: built, emptyOutDir: true, rollupOptions: { input: resolve(demo, "app-styles.html") } },
  });
});
test.afterAll(() => {
  rmSync(built, { recursive: true, force: true });
});
const DECLARATIONS = `
  background: rgb(255, 140, 0); color: rgb(0, 0, 0); border: 4px dashed rgb(255, 0, 0); border-radius: 0; padding: 14px 22px;
  min-height: 70px; font: 22px/2 serif; box-shadow: 0 0 8px rgb(255, 0, 0); text-shadow: 1px 1px rgb(255, 0, 0);
  text-transform: uppercase; letter-spacing: 3px;`;
const HOSTILE = `button:not(.v-btn), input, select, textarea, summary, a { ${DECLARATIONS} }`;

/** Puts a stylesheet first in the head, where an app imports `layers.css` and its own base styles. */
const addFirst = (page: Page, css: string): Promise<void> =>
  page.evaluate((text) => {
    const style = document.createElement("style");
    style.textContent = text;
    document.head.prepend(style);
  }, css);

/** What the hostile rules could change, of every control of the page. */
const looks = (page: Page): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>("[data-parts] :is(button, input, select, textarea, summary, a)")].map((control) => {
      const style = getComputedStyle(control);
      const box = control.getBoundingClientRect();
      const names = [
        "background-color", "color", "border-top", "border-bottom", "border-radius", "padding", "min-height", "font", "box-shadow", "text-shadow", "text-transform", "letter-spacing",
      ];
      const name = `${control.tagName.toLowerCase()}.${control.className} "${(control.getAttribute("aria-label") ?? control.textContent ?? "").trim().slice(0, 30)}"`;
      return `${name} | ${names.map((property) => `${property}: ${style.getPropertyValue(property)}`).join("; ")}; size: ${String(Math.round(box.width))}x${String(Math.round(box.height))}`;
    }),
  );

/** The properties that differ, one line per control: readable where two pictures are not. */
function changes(before: string[], after: string[]): string[] {
  return before.flatMap((line, index) => {
    const [name, was = ""] = line.split(" | ");
    const now = after[index]?.split(" | ")[1] ?? "";
    const old = was.split("; ");
    const differing = now.split("; ").filter((part, at) => part !== old[at]);
    return differing.length === 0 ? [] : [`${name ?? ""} -> ${differing.join("; ")}`];
  });
}

for (const vuetify of [true, false]) {
  test(`hostile element rules in app-base leave the library's parts alone, ${vuetify ? "with" : "without"} Vuetify`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error" || message.type() === "warning") errors.push(message.text());
    });
    await page.route(`${ORIGIN}/**`, async (route) => {
      const path = new URL(route.request().url()).pathname;
      await route.fulfill({ contentType: TYPES[extname(path)] ?? "application/octet-stream", body: readFileSync(join(built, path)) });
    });
    await page.goto(`${ORIGIN}/app-styles.html?vuetify=${vuetify ? "1" : "0"}`);
    await expect.poll(async () => ((await page.locator("[data-parts] table").count()) > 0 ? [] : errors.length > 0 ? errors : ["no table yet"])).toEqual([]);
    expect(errors).toEqual([]);
    await page.evaluate(() => document.fonts.ready);
    // A colour is read where it stops, not on its way there.
    await page.addStyleTag({ content: "*, *::before, *::after { transition: none !important; }" });
    const picture = () => page.screenshot({ fullPage: true, animations: "disabled" });
    const [before, drawn] = [await looks(page), await picture()];

    await addFirst(page, `${LAYERS}\n@layer app-base { ${HOSTILE} }`);
    expect(changes(before, await looks(page))).toEqual([]);
    expect((await picture()).equals(drawn)).toBe(true);

    // The same rules outside the layer do repaint, so the check above is not empty.
    await page.addStyleTag({ content: HOSTILE });
    expect(changes(before, await looks(page))).not.toEqual([]);
  });
}
