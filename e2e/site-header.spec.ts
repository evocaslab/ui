// The docs site's header in a real browser: the theme menu opens below the app bar in full (Vuetify's toolbar clips
// its content), the skip link is the first Tab stop, and a section deep link lands below the fixed bar.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

for (const width of [1280, 360]) {
  test(`${String(width)} px: the theme menu opens in full below the app bar`, async ({ page }) => {
    await page.setViewportSize({ width, height: 720 });
    await openStyled(page, "/#/collapsible");
    const button = page.locator("header").getByRole("button", { name: /^Theme:/u });
    const before = await button.boundingBox();
    await button.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    const bar = await page.locator("header").boundingBox();
    expect(box && bar && before).toBeTruthy();
    if (box === null || bar === null || before === null) return;
    // The menu hangs below the bar and stays inside the viewport; the bar's content did not scroll away.
    expect(box.y + box.height).toBeGreaterThan(bar.y + bar.height);
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect((await button.boundingBox())?.y).toBe(before.y);
    // The item under the bar's edge takes the click (not the clipped part).
    await page.getByRole("menuitemradio", { name: /^Dark/u }).click();
    await expect(page.locator("#app > .v-application")).toHaveClass(/\bv-theme--dark\b/u);
  });
}

test("the skip link is the first Tab stop and moves focus to the content", async ({ page }) => {
  await openStyled(page, "/#/collapsible");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Skip to content" });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});

test("a remembered dark theme is set before the app runs, so the first frame is dark", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("ui-demo.theme.v1", "dark"));
  // The app's own bundle never loads: what the reader sees is the frame before the app mounts.
  await page.route("**/assets/*.js", (route) => route.abort());
  await page.goto("/#/collapsible");
  const root = page.locator("html");
  await expect(root).toHaveAttribute("data-theme", "dark");
  expect(await root.evaluate((element) => getComputedStyle(element).colorScheme)).toBe("dark");
  expect(await page.locator("#app").innerHTML()).toBe("");
});

test("a section deep link scrolls the heading clear of the app bar", async ({ page }) => {
  await openStyled(page, "/#/collapsible#keyboard");
  const heading = page.locator("#keyboard");
  await expect(heading).toBeInViewport();
  const bar = await page.locator("header").boundingBox();
  const box = await heading.boundingBox();
  expect(bar !== null && box !== null && box.y >= bar.y + bar.height).toBe(true);
});
