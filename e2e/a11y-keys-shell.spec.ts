// Keyboard notes of the shell, menu, theme, language and user pages (see e2e/a11y-keys.spec.ts).
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

test(`keys: ${idOf("disclosure:0")}`, async ({ page }) => {
  await open(page, "disclosure");
  const trigger = example(page, "DisclosureExample").getByRole("button", { name: "Show details" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(example(page, "DisclosureExample").locator("[aria-expanded='true']")).toHaveCount(1);
  await page.keyboard.press("Space");
  await expect(example(page, "DisclosureExample").locator("[aria-expanded='true']")).toHaveCount(0);
});

test(`keys: ${idOf("nav:0")}`, async ({ page }) => {
  await open(page, "nav");
  const menu = example(page, "NavExample").getByRole("navigation", { name: "Main" });
  const reports = menu.getByRole("link", { name: /^Reports/u });
  await example(page, "NavExample").getByRole("button", { name: "Open menu (phone width)" }).focus();
  await tabTo(page, menu.locator("a[tabindex='0'], button[tabindex='0']"));
  await expect(menu.locator("[tabindex='0']")).toHaveCount(1);
  await page.keyboard.press("Home");
  await expect(menu.getByRole("button", { name: "Work" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menu.getByRole("link", { name: "Home" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(menu.getByRole("button", { name: "Work" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(menu.getByRole("link", { name: "Guide" })).toBeFocused();
  await expect(reports).toHaveAttribute("tabindex", "-1");
  await page.keyboard.press("Shift+Tab");
  expect(await menu.evaluate((node) => node.contains(document.activeElement))).toBe(false);
  await page.keyboard.press("Tab");
  await expect(menu.getByRole("link", { name: "Guide" })).toBeFocused();
});

test(`keys: ${idOf("nav:1")}`, async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await open(page, "nav");
  const opener = example(page, "NavExample").getByRole("button", { name: "Open menu (phone width)" });
  await opener.focus();
  await page.keyboard.press("Enter");
  const close = page.getByRole("button", { name: "Close the menu" });
  await expect.poll(async () => page.evaluate(() => document.activeElement?.closest(".ui-nav-drawer__panel") !== null)).toBe(true);
  await expect(close).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(close).toHaveCount(0);
  await expect(opener).toBeFocused();
});

async function shell(page: Page, width: number): Promise<ReturnType<Page["locator"]>> {
  await page.setViewportSize({ width, height: 900 });
  await open(page, "app-shell");
  return page.locator(".shell-frame .ui-shell").first();
}

test(`keys: ${idOf("app-shell:1")}`, async ({ page }) => {
  const frame = await shell(page, 500);
  const burger = frame.locator("[data-testid='shell-menu-open']");
  const panel = frame.locator(".ui-shell__rail");
  for (const key of ["Enter", "Space"]) {
    await burger.focus();
    await page.keyboard.press(key);
    await expect(burger).toHaveAttribute("aria-expanded", "true");
    await expect.poll(async () => panel.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(burger).toHaveAttribute("aria-expanded", "false");
    await expect(burger).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await expect(burger).toHaveAttribute("aria-expanded", "true");
  const box = await frame.boundingBox();
  if (box === null) throw new Error("no shell box");
  await page.mouse.click(box.x + box.width - 5, box.y + box.height / 2);
  await expect(burger).toHaveAttribute("aria-expanded", "false");
  await expect(burger).toBeFocused();
});

test(`keys: ${idOf("app-shell:2")}`, async ({ page }) => {
  const frame = await shell(page, 500);
  const panel = frame.locator(".ui-shell__rail");
  await frame.locator("[data-testid='shell-menu-open']").press("Enter");
  await expect.poll(async () => panel.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  for (const selector of [".ui-shell__bar", ".ui-shell__main"]) await expect(frame.locator(selector)).toHaveAttribute("inert", "");
  const skips = frame.locator(".ui-shell__skip");
  await expect(skips).toHaveCount(2);
  for (const skip of await skips.all()) await expect(skip).toHaveAttribute("inert", "");
  for (const key of ["Tab", "Shift+Tab"]) {
    for (let presses = 0; presses < 14; presses += 1) {
      await page.keyboard.press(key);
      // Past either end the focus may leave the page for the browser (the body), never reach the page behind.
      const outside = await frame.evaluate((root) => root.contains(document.activeElement) && document.activeElement?.closest(".ui-shell__rail") === null);
      expect(outside, `${key} ${String(presses)}`).toBe(false);
    }
  }
  await frame.locator(".ui-shell__close").focus();
  await page.keyboard.press("Tab");
  expect(await panel.evaluate((node) => node.contains(document.activeElement))).toBe(false);
});

test(`keys: ${idOf("app-shell:3")}`, async ({ page }) => {
  const frame = await shell(page, 1280);
  const mode = frame.getByRole("button", { name: /^Menu: / });
  await mode.focus();
  await page.keyboard.press("Enter");
  await expect(frame.getByRole("radiogroup", { name: "Menu mode" }).getByRole("radio")).toHaveCount(4);
  // The demo allows both sides (`sides`), so the second group is there too.
  await expect(frame.getByRole("radiogroup", { name: "Menu side" }).getByRole("radio")).toHaveCount(2);
  await frame.getByRole("radio", { name: /hidden/iu }).click();
  const burger = frame.locator("[data-testid='shell-menu-open']");
  await expect(burger).toBeVisible();
  await page.locator("h1").first().click();
  await page.keyboard.press("BracketLeft");
  await expect(burger).toHaveCount(0);
  await page.keyboard.press("BracketLeft");
  await expect(burger).toBeVisible();

  const panel = frame.locator(".ui-shell__rail");
  const main = frame.locator(".ui-shell__main");
  const left = async (): Promise<number> => (await main.boundingBox())?.x ?? -1;
  const before = await left();
  // Keyboard focus reveals the menu as an overlay: the page is not pushed and not locked.
  await burger.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, burger);
  await expect(panel).toBeVisible();
  expect(await left()).toBe(before);
  await expect(main).not.toHaveAttribute("inert");
  await page.keyboard.press("Enter");
  await expect.poll(async () => panel.evaluate((node) => node.contains(document.activeElement))).toBe(true);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  // A click toggles it, a press outside closes it.
  await burger.click();
  await expect(panel).toBeVisible();
  await burger.click();
  await expect(panel).toBeHidden();
  await page.mouse.move(1, 1);
  await burger.click();
  await expect(panel).toBeVisible();
  await page.locator("h1").first().click();
  await expect(panel).toBeHidden();
  await burger.hover();
  await expect(panel).toBeVisible();
  // Away from the button and the panel: the bottom right corner of the window.
  await page.mouse.move(1270, 890);
  await expect(panel).toBeHidden();
});

test(`keys: ${idOf("tab-bar:0")}`, async ({ page }) => {
  await open(page, "tab-bar");
  const demo = example(page, "TabBarExample");
  const bar = demo.getByRole("navigation", { name: "Main" });
  await bar.getByRole("link", { name: "Home" }).focus();
  await page.keyboard.press("Tab");
  await expect(bar.getByRole("link", { name: /Pantry/u })).toBeFocused();
  await page.keyboard.press("Tab");
  const add = bar.getByRole("button", { name: "Add to this page" });
  await expect(add).toBeFocused();
  await add.press("Enter");
  await expect(demo.getByText("add pressed", { exact: true })).toBeVisible();
  await bar.getByRole("link", { name: "Home" }).click();
  await expect(demo.getByText("went to /", { exact: true })).toBeVisible();
  await add.press("Space");
  await expect(demo.getByText("add pressed", { exact: true })).toBeVisible();
  await add.focus();
  await page.keyboard.press("Tab");
  await expect(bar.getByRole("link", { name: "Tasks" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("link", { name: "Tasks" })).toHaveAttribute("aria-current", "page");
});

test(`keys: ${idOf("page-header:0")}`, async ({ page }) => {
  await open(page, "page-header");
  const demo = example(page, "PageHeaderExample");
  const crumbs = demo.getByRole("navigation", { name: "Breadcrumbs" });
  await crumbs.getByRole("link", { name: "Home" }).focus();
  await tabTo(page, crumbs.getByRole("link", { name: "Reports" }));
  await tabTo(page, demo.getByRole("button", { name: "Rename" }));
  const help = demo.getByRole("button", { name: "Help" });
  await tabTo(page, help);
  await expect(help).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Enter");
  await expect(help).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Space");
  await expect(help).toHaveAttribute("aria-expanded", "true");
});

test(`keys: ${idOf("page-header:1")}`, async ({ page }) => {
  await open(page, "page-header");
  const demo = example(page, "PageHeaderExample");
  const home = demo.getByRole("navigation", { name: "Breadcrumbs" }).getByRole("link", { name: "Home" });
  const navigated = demo.getByText(/^Navigated to:/u);
  // The page's own listener runs after the component's: it records whether the browser still has the click, then
  // stops it, so no new tab or window opens.
  await page.evaluate(() => {
    window.addEventListener("click", (event) => {
      document.body.dataset["kept"] = String(!event.defaultPrevented);
      event.preventDefault();
    });
  });
  for (const modifier of ["Control", "Meta", "Shift"] as const) {
    await home.click({ modifiers: [modifier] });
    await expect(page.locator("body")).toHaveAttribute("data-kept", "true");
    await expect(navigated).toContainText("(click a crumb)");
  }
  await home.click();
  await expect(page.locator("body")).toHaveAttribute("data-kept", "false");
  await expect(navigated).not.toContainText("(click a crumb)");
});

test(`keys: ${idOf("page-templates:0")}`, async ({ page }) => {
  page.on("pageerror", (error) => console.log(`DIAG pageerror ${error.message}`));
  page.on("console", (message) => { if (message.type() !== "log") console.log(`DIAG console ${message.text().slice(0, 300)}`); });
  await open(page, "page-templates");
  console.log(`DIAG regions ${(await page.locator('[role=region], section[aria-label]').evaluateAll((nodes) => nodes.map((n) => `${n.getAttribute("aria-label") ?? ""}#${String(n.querySelectorAll("button").length)}`))).join("; ")}`);
  console.log(`DIAG buttons ${(await example(page, "PageTemplatesExample").getByRole("button").evaluateAll((nodes) => nodes.map((n) => n.textContent?.trim()))).join("; ")}`);
  const demo = example(page, "PageTemplatesExample");
  await demo.getByRole("button", { name: "form", exact: true }).click();
  const form = demo.locator("form").first();
  await expect(demo.getByRole("button", { name: "Save", exact: true })).toBeVisible();
  await form.getByRole("textbox", { name: "Name" }).press("Enter");
  await expect(demo.getByRole("button", { name: "Saving" })).toBeVisible();
});

test(`keys: ${idOf("theme:0")}`, async ({ page }) => {
  await open(page, "theme");
  const demo = example(page, "ThemeExample");
  const button = demo.getByRole("button", { name: /^Theme: / });
  const item = (name: string) => page.getByRole("menuitemradio", { name });
  for (const [key, name] of [["Enter", "System"], ["Space", "System"], ["ArrowDown", "Light"]] as const) {
    await button.focus();
    await page.keyboard.press(key);
    await expect(item(name), key).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  }
  await page.keyboard.press("ArrowUp");
  await expect(item("System")).toBeFocused();
  await page.keyboard.press("Home");
  await expect(item("Light")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(item("Dark")).toBeFocused();
  await page.keyboard.press("End");
  await expect(item("System")).toBeFocused();
  await page.keyboard.press("l");
  await expect(item("Light")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(demo.getByRole("button", { name: "Theme: Light" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(item("System")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(demo.getByRole("button", { name: "Theme: Light" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(item("Light")).toBeFocused();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(demo.getByRole("button", { name: "Theme: Dark" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await demo.getByRole("button", { name: "Theme: Dark" }).press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.locator("h1").first().click();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test(`keys: ${idOf("theme:1")}`, async ({ page }) => {
  await open(page, "theme");
  const demo = example(page, "ThemeExample");
  const radio = (name: string) => demo.getByRole("group", { name: "Theme" }).getByRole("radio", { name });
  await demo.getByRole("button", { name: /^Theme: / }).focus();
  await page.keyboard.press("Tab");
  await expect(radio("System")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(radio("Light")).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(radio("Dark")).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(radio("Light")).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(demo.getByRole("button", { name: "Cycle" })).toBeFocused();
});

test(`keys: ${idOf("theme-panel:0")}`, async ({ page }) => {
  await open(page, "theme-panel");
  const panel = example(page, "ThemePanelExample").getByRole("region", { name: "Theme and colors" });
  const light = panel.getByRole("region", { name: "Light theme" });
  const dark = panel.getByRole("region", { name: "Dark theme" });
  // Each custom colour is a native picker followed by its hex field.
  const custom = (section: Locator) =>
    ["Custom accent", "Custom background", "Custom foreground"].flatMap((name) => [
      section.getByRole("textbox", { name, exact: true }),
      section.getByRole("textbox", { name: `${name}: Hex code`, exact: true }),
    ]);
  const stops = [
    panel.getByRole("group", { name: "Mode" }).getByRole("radio", { checked: true }),
    panel.getByRole("group", { name: "Contrast" }).getByRole("radio", { checked: true }),
    light.getByRole("group", { name: "Theme presets" }).getByRole("radio", { checked: true }),
    light.getByRole("group", { name: "Accent color" }).getByRole("radio", { checked: true }),
    // The demo's light accent is filled, so its Clear button is a stop too (an empty field's is disabled).
    ...custom(light).slice(0, 2),
    light.getByRole("button", { name: "Clear" }).and(light.locator("button:not([disabled])")),
    ...custom(light).slice(2),
    dark.getByRole("group", { name: "Theme presets" }).getByRole("radio", { checked: true }),
    dark.getByRole("group", { name: "Accent color" }).getByRole("radio", { checked: true }),
    ...custom(dark),
  ];
  await panel.getByRole("button", { name: "Reset to brand default" }).focus();
  for (const stop of stops) {
    await page.keyboard.press("Tab");
    await expect(stop).toBeFocused();
  }
  // One stop per group, and the arrows move inside it and select.
  const mode = panel.getByRole("group", { name: "Mode" });
  await mode.getByRole("radio", { checked: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(mode.getByRole("radio", { name: "Dark" })).toBeChecked();
  await expect(mode.getByRole("radio", { name: "Dark" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(panel.getByRole("group", { name: "Contrast" }).getByRole("radio", { checked: true })).toBeFocused();
});

test(`keys: ${idOf("theme-panel:1")}`, async ({ page }) => {
  await open(page, "theme-panel");
  const light = example(page, "ThemePanelExample").getByRole("region", { name: "Light theme" });
  const hex = light.getByRole("textbox", { name: "Custom foreground: Hex code" });
  await hex.pressSequentially("#000000");
  const chosen = page.getByText(/^Chosen:/u);
  await expect(chosen).toContainText("#000000");
  for (const key of ["Enter", "Space"]) {
    // White text on the light background does not read: refused with a message and a button.
    await hex.fill("");
    await hex.pressSequentially("#ffffff");
    const nearest = light.getByRole("button", { name: /#[0-9a-f]{6}/iu });
    await expect(light.getByRole("status").filter({ hasText: /\S/u })).toBeVisible();
    await expect(chosen).not.toContainText("#ffffff");
    await nearest.press(key);
    await expect(nearest).toHaveCount(0);
    await expect(hex).not.toHaveAttribute("aria-invalid", "true");
    await expect(chosen).not.toContainText("#ffffff");
  }
});

test(`keys: ${idOf("locale:0")}`, async ({ page }) => {
  await open(page, "locale");
  const demo = example(page, "LocaleExample");
  const button = demo.getByRole("button", { name: /Language: / }).first();
  const items = page.getByRole("menu").getByRole("menuitemradio");
  for (const key of ["Enter", "Space", "ArrowDown"]) {
    await button.focus();
    await page.keyboard.press(key);
    await expect(items.first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(button).toBeFocused();
  }
  await page.keyboard.press("Enter");
  await page.keyboard.press("End");
  await expect(items.last()).toBeFocused();
  await page.keyboard.press("Home");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(items.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  await expect(button).toBeFocused();
  await expect(button).toHaveAccessibleName(/Українська/u);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(button).toHaveAccessibleName(/English/u);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await button.press("Enter");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.locator("h1").first().click();
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test(`keys: ${idOf("locale:1")}`, async ({ page }) => {
  await open(page, "locale");
  const demo = example(page, "LocaleExample");
  const group = demo.getByRole("group", { name: "Language" }).first();
  await demo.getByRole("button", { name: /Language: / }).first().focus();
  await page.keyboard.press("Tab");
  await expect(group.getByRole("radio", { name: /Eng/u })).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(group.getByRole("radio", { name: /Укр/u })).toBeChecked();
  await page.keyboard.press("ArrowLeft");
  await expect(group.getByRole("radio", { name: /Eng/u })).toBeChecked();
  await page.keyboard.press("Tab");
  expect(await group.evaluate((node) => node.contains(document.activeElement))).toBe(false);
});

test(`keys: ${idOf("start-page:0")}`, async ({ page }) => {
  await open(page, "start-page");
  const demo = example(page, "StartPageExample");
  const radio = (name: string) => demo.getByRole("radio", { name });
  await radio("Calendar").focus();
  await page.keyboard.press("ArrowDown");
  // Reports is disabled: the arrow goes past it.
  await expect(radio("Records")).toBeChecked();
  await page.keyboard.press("ArrowDown");
  await expect(radio("Calendar")).toBeChecked();
  await page.keyboard.press("ArrowUp");
  await expect(radio("Records")).toBeFocused();
  for (const key of ["Space", "Enter"]) {
    await radio("Calendar").focus();
    await expect(radio("Calendar")).not.toBeChecked();
    await page.keyboard.press(key);
    await expect(radio("Calendar"), key).toBeChecked();
    await page.keyboard.press("ArrowDown");
    await expect(radio("Records")).toBeChecked();
  }
  await page.keyboard.press("Tab");
  await expect(demo.getByRole("button", { name: /start page/iu })).toBeFocused();
});

test(`keys: ${idOf("start-page:1")}`, async ({ page }) => {
  await open(page, "start-page");
  const demo = example(page, "StartPageExample");
  const button = demo.getByRole("button", { name: /start page/iu });
  await button.focus();
  const first = await button.innerText();
  await page.keyboard.press("Enter");
  await expect(button).not.toHaveText(first);
  await page.keyboard.press("Space");
  await expect(button).toHaveText(first);
});

const pinned = (page: Page) => example(page, "PinsExample").getByRole("navigation", { name: "Pinned pages" });

test(`keys: ${idOf("pins:0")}`, async ({ page }) => {
  await open(page, "pins");
  const demo = example(page, "PinsExample");
  const toggle = demo.getByRole("button", { name: /^(Pin|Unpin) Orders/u });
  await pinned(page).getByRole("link").first().focus();
  await tabTo(page, toggle);
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
});

test(`keys: ${idOf("pins:1")}`, async ({ page }) => {
  await open(page, "pins");
  const bar = pinned(page);
  const menus = bar.locator("details > summary, details > button, [aria-haspopup]");
  const first = bar.getByRole("link", { name: "Reports" });
  await first.focus();
  await page.keyboard.press("Tab");
  await expect(menus.first()).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("button", { name: /Rename/u })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menus.first()).toBeFocused();
  await page.keyboard.press("Space");
  const rename = bar.getByRole("button", { name: /Rename/u });
  await expect(rename).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menus.first()).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(bar.getByRole("link", { name: "Team" })).toBeFocused();

  await menus.first().press("Enter");
  await rename.press("Enter");
  await bar.getByRole("textbox").fill("Numbers");
  await page.keyboard.press("Enter");
  await expect(bar.getByRole("link", { name: "Numbers" })).toBeVisible();
  await menus.first().press("Enter");
  await rename.press("Enter");
  await bar.getByRole("textbox").fill("Nothing");
  await page.keyboard.press("Escape");
  await expect(bar.getByRole("link", { name: "Numbers" })).toBeVisible();

  await menus.first().press("Enter");
  const later = bar.getByRole("button", { name: /(right|down|later)/iu });
  await later.press("Enter");
  await expect(bar.getByRole("link").nth(1)).toHaveText("Numbers");
  await expect(later).toBeFocused();
  await bar.getByRole("button", { name: /unpin/iu }).press("Enter");
  await expect(bar.getByRole("link", { name: "Numbers" })).toHaveCount(0);
  await expect(menus.nth(1)).toBeFocused();
});

test(`keys: ${idOf("pins:2")}`, async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 900 });
  await open(page, "pins");
  const bar = pinned(page);
  const button = bar.locator("summary.ui-pins__collapse-btn");
  await expect(bar.getByRole("link")).toHaveCount(0);
  for (const key of ["Enter", "Space"]) {
    await button.press(key);
    await expect(bar.getByRole("link", { name: "Reports" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(bar.getByRole("link")).toHaveCount(0);
    await expect(button).toBeFocused();
  }
  await page.keyboard.press("Enter");
  const menu = bar.locator("li").first().locator("summary");
  await menu.press("Enter");
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await expect(bar.getByRole("link", { name: "Reports" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(button).toBeFocused();
  await expect(bar.getByRole("link")).toHaveCount(0);
});

test(`keys: ${idOf("brand:0")}`, async ({ page }) => {
  await open(page, "brand");
  const brands = example(page, "BrandExample").locator(".ui-brand");
  await expect(brands.first()).toBeVisible();
  await expect(example(page, "BrandExample").locator(".ui-brand a, .ui-brand button, .ui-brand [tabindex]")).toHaveCount(0);
});

test(`keys: ${idOf("user-menu:0")}`, async ({ page }) => {
  await open(page, "user-menu");
  const demo = example(page, "UserMenuExample");
  const button = demo.getByRole("button", { name: /^Alex Example/u });
  await demo.getByRole("checkbox", { name: "update available" }).focus();
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(button).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Tab");
    const panel = await button.getAttribute("aria-controls");
    expect(await page.evaluate((id) => document.getElementById(id)?.contains(document.activeElement), panel ?? "")).toBe(true);
    await button.focus();
    await page.keyboard.press(key);
    await expect(button).toHaveAttribute("aria-expanded", "false");
  }
});

test(`keys: ${idOf("user-menu:1")}`, async ({ page }) => {
  await open(page, "user-menu");
  const button = example(page, "UserMenuExample").getByRole("button", { name: /^Alex Example/u });
  await button.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await page.locator("h1").first().click();
  await expect(button).toHaveAttribute("aria-expanded", "false");
  await button.press("Enter");
  await button.press("Shift+Tab");
  await expect(button).toHaveAttribute("aria-expanded", "false");
});
