// Shoots mock.html in both variants, light and dark, at 360 and 1280 px, and checks what the pictures promise: one
// control height per width, one primary button, nothing wider than the screen.
// Run from the repo root: node docs/design/one-control-system/render.mjs
import { fileURLToPath } from "node:url";

import { chromium } from "@playwright/test";

const here = new URL("./", import.meta.url);
const browser = await chromium.launch();
let failed = false;
for (const width of [1280, 360]) {
  const page = await browser.newPage({ viewport: { width, height: 760 }, deviceScaleFactor: width === 360 ? 2 : 1 });
  for (const variant of ["outline", "soft"]) {
    for (const theme of ["light", "dark"]) {
      await page.goto(`${new URL("mock.html", here).href}?variant=${variant}&theme=${theme}`);
      const seen = await page.evaluate(() => {
        const shown = [...document.querySelectorAll(".c, .search")].filter((node) => node.getClientRects().length > 0);
        return {
          heights: [...new Set(shown.map((node) => node.getBoundingClientRect().height))],
          primary: shown.filter((node) => node.classList.contains("primary")).length,
          sideways: document.documentElement.scrollWidth - window.innerWidth,
        };
      });
      const ok = seen.heights.length === 1 && seen.primary === 1 && seen.sideways <= 0;
      failed ||= !ok;
      const name = `${variant}-${theme}-${String(width)}.png`;
      await page.screenshot({ path: fileURLToPath(new URL(name, here)), fullPage: true });
      console.log(ok ? "ok  " : "FAIL", name, JSON.stringify(seen));
    }
  }
  await page.close();
}
await browser.close();
process.exitCode = failed ? 1 : 0;
