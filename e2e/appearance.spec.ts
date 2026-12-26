// B-261219-ui-appearance-typography-and-a11y-panel: in a real browser, a doubled root font clips nothing and adds no
// sideways scroll, the head script paints a stored choice before the app, reduce motion stops transitions, and with the
// app's context menus off the browser keeps its own.
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const KEY = "ui.appearance.v1";

/** Stores a choice and loads the shipped head script and its stylesheet, as an app's page would. */
async function openWith(page: Page, slug: string, choice: Record<string, unknown>): Promise<void> {
  await openStyled(page, `/#/${slug}`);
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [KEY, JSON.stringify(choice)] as const);
  await page.addScriptTag({ path: "src/static/theme-init.js" });
  await page.addStyleTag({ path: "src/theme/appearance.css" });
}

/** What a doubled font must not do: scroll the page sideways, or cut a control's own text. */
async function clipped(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push(`page is ${String(root.scrollWidth - root.clientWidth)} px too wide`);
    for (const node of document.querySelectorAll<HTMLElement>(".v-main :is(button, label, legend, h1, h2, h3, th, select)")) {
      const style = getComputedStyle(node);
      if (node.offsetParent === null || node.closest("[inert]") !== null || style.textOverflow === "ellipsis") continue;
      const cut = style.overflowX !== "visible" && node.scrollWidth > node.clientWidth + 1;
      const short = style.overflowY !== "visible" && node.scrollHeight > node.clientHeight + 1;
      if (cut || short) found.push(`${node.tagName} ${node.className}: ${node.textContent.trim().slice(0, 40)}`);
    }
    return found;
  });
}

for (const slug of ["appearance-panel", "theme-panel", "app-shell", "list-helpers"]) {
  test(`a 200 % font clips nothing on ${slug}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await openWith(page, slug, { fontSize: 2 });
    await expect(page.locator("html")).toHaveCSS("font-size", "32px");
    expect(await clipped(page)).toEqual([]);
  });
}

test("reduce motion stops the panel's transitions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openStyled(page, "/#/appearance-panel");
  const option = page.locator(".ui-theme-panel__option").first();
  await expect(option).toHaveCSS("transition-duration", "0.12s");
  await openWith(page, "appearance-panel", { motion: "reduce" });
  await expect(option).not.toHaveCSS("transition-duration", "0.12s");
});

test("with the app's context menus off, a right click is left to the browser", async ({ page }) => {
  await openWith(page, "context-actions", { customContextMenus: false });
  const row = page.locator(".ui-ctx").first();
  const prevented = await row.evaluate((node) => {
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    node.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(false);
  await row.click({ button: "right" });
  await expect(page.getByRole("menu")).toHaveCount(0);
});
