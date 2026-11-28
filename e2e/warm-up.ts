import { chromium } from "@playwright/test";

// A cold Vite dev server optimizes dependencies on the first visits and reloads the page; measuring during that gives
// an unstyled, too-wide page. Visit the demo twice before the tests start.
export default async function warmUp(): Promise<void> {
  const base = process.env["UI_E2E_BASE_URL"] ?? "http://localhost:5198";
  const browser = await chromium.launch();
  const page = await browser.newPage();
  for (let visit = 0; visit < 2; visit += 1) {
    await page.goto(`${base}/#/accordion`);
    await page.locator(".v-main").waitFor();
    await page.waitForLoadState("networkidle");
  }
  await browser.close();
}
