// UiAppShell in a real browser (R-2611221025-b43e): the menu and the top bar as one frame at 1280 px (rail) and 390 px
// (drawer), light and dark, expanded and collapsed. jsdom has no layout, so heights, alignment, truncation, focus order
// and contrast are measured here. Screenshots go to SHELL_SHOTS when it is set (for a human look), not to the repo.
import { expect, test, type Page } from "@playwright/test";

import { pickDarkTheme, shellSettled } from "./styled";

const shots = process.env["SHELL_SHOTS"];

async function open(page: Page, theme: "light" | "dark"): Promise<void> {
  await page.goto("/#/app-shell");
  await expect(page.locator(".v-main")).toBeVisible();
  if (theme === "dark") {
    await pickDarkTheme(page);
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.waitForLoadState("networkidle");
}

async function shoot(page: Page, name: string): Promise<void> {
  if (shots === undefined) return;
  // The narrow drawer is fixed to the window, so a phone shot is the whole viewport; the wide shot is the frame.
  if (name.startsWith("narrow")) await page.screenshot({ path: `${shots}/${name}.png` });
  else await page.locator(".shell-frame").screenshot({ path: `${shots}/${name}.png` });
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`wide 1280, ${theme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: theme });

    test("rail header and bar share one height and line; the foot lines up with the entries", async ({ page }) => {
      await open(page, theme);
      const head = await page.locator(".ui-shell__rail-head").boundingBox();
      const bar = await page.locator(".ui-shell__bar").boundingBox();
      expect(head?.height).toBe(bar?.height);
      expect(head?.y).toBe(bar?.y);
      // The entries' icon column starts at their link box plus 0.75 rem of padding (the demo's icons are letters).
      const linkBox = await page.locator(".shell-frame .ui-nav__link").first().boundingBox();
      const link = linkBox === null ? null : { x: linkBox.x + 12 };
      const about = await page.locator(".shell-frame [data-testid=nav-about] .ui-shell-icon").boundingBox();
      const toggle = await page.locator(".shell-frame [data-testid=nav-mode-toggle] .ui-shell-icon").boundingBox();
      expect(about?.x).toBe(link?.x);
      expect(toggle?.x).toBe(link?.x);
      const row = await page.locator(".shell-frame [data-testid=nav-about]").boundingBox();
      expect(row?.height).toBe(44);
      await expect(page.locator(".shell-frame [data-testid=nav-about] .ui-nav-footer__label")).toHaveText("v0.1.0");
      expect(await page.locator(".shell-frame [data-testid=nav-about] .ui-nav-footer__label").evaluate((node) => node.getBoundingClientRect().height)).toBeLessThan(24);
      await expect(page.locator("[data-testid=shell-menu-open]")).toHaveCount(0);
      await shoot(page, `wide-expanded-${theme}`);
    });

    test("collapses to icons with names and tooltips, and the expand control keeps its place", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-mode-compact]").check({ force: true });
      await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--collapsed/);
      await expect(page.locator(".shell-frame [data-testid=nav-mode]")).toHaveAttribute("aria-label", "Menu: Compact");
      await expect(page.locator(".shell-frame [data-testid=nav-about]")).toHaveAttribute("title", /37fcda006f39/);
      await shellSettled(page);
      const rail = await page.locator(".ui-shell__rail").boundingBox();
      expect(rail?.width).toBeLessThan(80);
      await shoot(page, `wide-collapsed-${theme}`);
      // The picker closes on a choice: open it again.
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-mode-full]").check({ force: true });
      await expect(page.locator(".ui-shell")).not.toHaveClass(/ui-shell--collapsed/);
    });

    test("the chosen mode survives a reload", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-mode-compact]").check({ force: true });
      await page.reload();
      await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--collapsed/);
    });

    test("the chosen side survives a reload", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-side-end]").click({ force: true });
      await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--end/);
      await page.reload();
      await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--end/);
    });

    test("hover mode keeps the icon column, widens over the page and does not move it", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-mode-hover]").check({ force: true });
      await shellSettled(page);
      const main = await page.locator(".ui-shell__main").boundingBox();
      // The pointer is still over the foot from the choice: leave and come back, like a user would.
      await page.mouse.move(700, 400);
      await page.locator(".ui-shell__rail .ui-nav__link").first().hover();
      await expect(page.locator(".ui-shell")).toHaveClass(/ui-shell--peek/);
      await shellSettled(page);
      expect((await page.locator(".ui-shell__rail").boundingBox())?.width).toBeGreaterThan(150);
      expect((await page.locator(".ui-shell__main").boundingBox())?.x).toBe(main?.x);
      await page.locator("[data-testid=shell-pin]").click();
      await expect(page.locator(".ui-shell")).not.toHaveClass(/ui-shell--collapsed/);
    });

    test("a skip link shows only while focused, also in a shell framed down the page", async ({ page }) => {
      await open(page, theme);
      const link = page.locator(".shell-frame .ui-shell__skip").first();
      await link.scrollIntoViewIfNeeded();
      // What is drawn at the link's own centre: something else while it is hidden, the link itself once focused.
      const onTop = () =>
        link.evaluate((node) => {
          const box = node.getBoundingClientRect();
          return document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2) === node;
        });
      expect(await onTop()).toBe(false);
      await link.focus();
      expect(await onTop()).toBe(true);
    });

    test("tab order: skip link, bar controls, then the menu", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame").evaluate((node) => (node.querySelector<HTMLElement>(".ui-shell__skip")?.focus(), undefined));
      const order: string[] = [];
      for (let step = 0; step < 6; step += 1) {
        order.push(await page.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? document.activeElement?.className ?? ""));
        await page.keyboard.press("Tab");
      }
      expect(order[0]).toContain("ui-shell__skip");
      expect(order.indexOf("shell-search")).toBeGreaterThan(0);
    });
  });

  test.describe(`narrow 390, ${theme}`, () => {
    // Reduced motion also checks that path: the drawer is in place at once, so the shot is not taken mid-slide.
    test.use({ viewport: { width: 390, height: 800 }, colorScheme: theme, reducedMotion: "reduce" });

    test("the menu button in the bar opens a drawer; Esc closes it; nothing overflows", async ({ page }) => {
      await open(page, theme);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await expect(page.locator(".shell-frame [data-testid=nav-toggle]")).toHaveCount(0);
      const burger = page.locator("[data-testid=shell-menu-open]");
      await shoot(page, `narrow-closed-${theme}`);
      await burger.click();
      await expect(burger).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(".ui-shell__rail")).toBeVisible();
      await shoot(page, `narrow-open-${theme}`);
      await page.keyboard.press("Escape");
      await expect(burger).toHaveAttribute("aria-expanded", "false");
      await expect(burger).toBeFocused();
    });

    test("nothing paints over the open drawer's head (the demo's app bar included), and Tab stays in the drawer", async ({ page }) => {
      await open(page, theme);
      await page.locator("[data-testid=shell-menu-open]").click();
      await expect(page.locator(".ui-shell__rail")).toBeVisible();
      const onTop = await page.locator(".ui-shell__rail-head").evaluate((head) => {
        const box = head.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + 24, box.top + box.height / 2);
        return head.closest(".ui-shell__rail")?.contains(hit) === true ? "rail" : `${hit?.tagName ?? ""}.${hit?.className ?? ""}`;
      });
      expect(onTop).toBe("rail");
      // The shell's own bar and page are inert, so Tab never lands there (the demo's chrome around the frame is not
      // the shell's: in an app the shell is the whole page).
      for (let step = 0; step < 12; step += 1) {
        await page.keyboard.press("Tab");
        const where = await page.evaluate(() => {
          const active = document.activeElement;
          return active?.closest(".ui-shell") !== null && active?.closest(".ui-shell__rail") === null ? active?.className : "ok";
        });
        expect(where).toBe("ok");
      }
    });
  });

  test.describe(`wide 1280 hidden, ${theme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: theme, reducedMotion: "reduce" });

    test("hidden: no rail, the bar's menu button opens the drawer over the page", async ({ page }) => {
      await open(page, theme);
      await page.locator(".shell-frame [data-testid=nav-mode]").click();
      await page.locator(".shell-frame [data-testid=nav-mode-hidden]").click({ force: true });
      await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
      const burger = page.locator("[data-testid=shell-menu-open]");
      await burger.click();
      await expect(page.locator(".ui-shell__rail")).toBeVisible();
      await shoot(page, `wide-hidden-open-${theme}`);
      await page.keyboard.press("Escape");
      await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
      await expect(burger).toBeFocused();
    });
  });
}

// The hidden menu's reveal (B-261203-ui-nav-hover-reveal-mode): hover, keyboard and touch on the bar's menu button.
async function hidden(page: Page): Promise<void> {
  await open(page, "light");
  await page.locator(".shell-frame [data-testid=nav-mode]").click();
  await page.locator(".shell-frame [data-testid=nav-mode-hidden]").click({ force: true });
  await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
}

test.describe("wide 1280 hidden menu reveal", () => {
  test.use({ viewport: { width: 1280, height: 900 }, reducedMotion: "reduce" });

  test("hover opens it over the page without pushing it; the way into the panel keeps it; leaving closes it", async ({ page }) => {
    await hidden(page);
    // The frame sits mid-window first: left at the top, the demo's fixed app bar covers the menu button, Playwright
    // scrolls the page to reach it, and the window-relative boxes below then differ without the shell moving anything.
    await page.locator(".shell-frame").evaluate((node) => {
      node.scrollIntoView({ block: "center" });
    });
    const before = await page.locator(".ui-shell__main").boundingBox();
    const burger = page.locator("[data-testid=shell-menu-open]");
    await burger.hover();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await expect(burger).toHaveAttribute("aria-expanded", "true");
    expect(await page.locator(".ui-shell__main").boundingBox()).toEqual(before);
    await page.locator(".ui-shell__rail .ui-nav__link").first().hover();
    await page.waitForTimeout(600); // longer than the close delay
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.locator(".ui-shell__main").hover({ position: { x: 600, y: 200 } });
    await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
  });

  test("a click outside closes it; Escape closes it from the page too", async ({ page }) => {
    await hidden(page);
    const burger = page.locator("[data-testid=shell-menu-open]");
    await burger.hover();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.locator(".ui-shell__main").click({ position: { x: 600, y: 200 } });
    await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
    await burger.hover();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
  });

  test("keyboard: focus opens it, Enter moves in, nothing is trapped, Escape returns to the icon", async ({ page }) => {
    await hidden(page);
    const burger = page.locator("[data-testid=shell-menu-open]");
    await burger.focus();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator(".ui-shell__rail .ui-nav__link").first()).toBeFocused();
    await expect(page.locator(".ui-shell__main")).not.toHaveAttribute("inert", /.*/);
    await page.keyboard.press("Escape");
    await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
    await expect(burger).toBeFocused();
  });
});

// The mode picker is wider than the icon rail, so it reaches over the page (B-261220-shared-ui-sidebar-menu-switcher-ux).
// The demo frames the shell in a 30rem box; here it fills the window, as an app's shell does. The content column is made
// positioned, like an app's cards and buttons: it must still be painted under the picker.
async function fullWindow(page: Page): Promise<void> {
  await open(page, "light");
  await page.addStyleTag({
    content: `.v-navigation-drawer, .v-app-bar, .code-block { display: none !important; }
      .shell-frame { position: fixed; inset: 0; z-index: 5000; height: auto !important; --ui-shell-h: 100vh !important; }
      .shell-frame .ui-shell__main { position: relative; z-index: 1; }`,
  });
}

async function pickMenu(page: Page, testid: string): Promise<void> {
  await page.locator(".shell-frame [data-testid=nav-mode]").click();
  await page.locator(`.shell-frame [data-testid=${testid}]`).click();
}

/** The picker's choices that are not wholly painted on top: hidden under the page, clipped or outside the window. */
async function hiddenChoices(page: Page): Promise<string[]> {
  return page.locator(".shell-frame .ui-nav-footer__chooser").evaluate((chooser) =>
    [...chooser.querySelectorAll<HTMLElement>("[role=radio]")].flatMap((choice) => {
      // A short window scrolls the panel.
      choice.scrollIntoView({ block: "nearest" });
      const box = choice.getBoundingClientRect();
      const xs = [box.left + 3, box.left + box.width / 2, box.right - 3];
      const ys = [box.top + 3, box.bottom - 3];
      const seen = xs.every((x) => ys.every((y) => choice.contains(document.elementFromPoint(x, y))));
      return seen ? [] : [choice.dataset["testid"] ?? ""];
    }),
  );
}

async function expectPickerOnTop(page: Page): Promise<void> {
  await shellSettled(page);
  await page.locator(".shell-frame [data-testid=nav-mode]").click();
  await expect(page.locator(".shell-frame [data-testid=nav-mode-group]")).toBeVisible();
  expect(await hiddenChoices(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(page.locator(".shell-frame [data-testid=nav-mode]")).toBeFocused();
}

for (const height of [900, 360]) {
  test.describe(`mode picker over the page, 1280x${String(height)}`, () => {
    test.use({ viewport: { width: 1280, height }, reducedMotion: "reduce" });

    for (const dir of ["ltr", "rtl"]) {
      for (const side of ["start", "end"]) {
        test(`the whole panel shows in every mode, side ${side}, ${dir}`, async ({ page }) => {
          await fullWindow(page);
          await page.evaluate((value) => (document.documentElement.dir = value), dir);
          await pickMenu(page, `nav-side-${side}`);
          await expectPickerOnTop(page);
          await pickMenu(page, "nav-mode-compact");
          await expectPickerOnTop(page);
          await pickMenu(page, "nav-mode-hover");
          await page.locator(".shell-frame .ui-shell__rail .ui-nav__link").first().focus();
          await expectPickerOnTop(page);
          await pickMenu(page, "nav-mode-hidden");
          await page.locator("[data-testid=shell-menu-open]").click();
          await expectPickerOnTop(page);
        });
      }
    }
  });
}

test.describe("hidden menu reveal on touch", () => {
  test.use({ viewport: { width: 1280, height: 900 }, hasTouch: true, reducedMotion: "reduce" });

  test("a tap toggles the panel; there is no hover", async ({ page }) => {
    await hidden(page);
    const burger = page.locator("[data-testid=shell-menu-open]");
    await burger.tap();
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.waitForTimeout(600);
    await expect(page.locator(".ui-shell__rail")).toBeVisible();
    await page.locator(".ui-shell__main").tap({ position: { x: 600, y: 200 } });
    await expect(page.locator(".shell-frame .ui-shell__rail")).toHaveCount(0);
    await burger.tap();
    await expect(burger).toHaveAttribute("aria-expanded", "true");
    await page.locator("[data-testid=shell-menu-close]").tap(); // the open panel covers the icon
    await expect(burger).toHaveAttribute("aria-expanded", "false");
  });
});
