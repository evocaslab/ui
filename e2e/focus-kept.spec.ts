// B-270102-cancel-cancels-and-focus-stays: no button press may drop the keyboard focus to the page. Every button of
// every demo page is pressed with Enter; a pressed control that disables or removes itself fails here.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { pages } from "../demo/registry";

/** Buttons pressed on one page; one of each class and name, so a row's repeated buttons count once. */
const MAX_BUTTONS = 80;
/** Looked at right after the press (a busy button must not be disabled) and once the work and transitions are over. */
const LOOKS_MS = [60, 900];
/** Marks the buttons of the walk, so each can be found again after a reload. */
const MARK = "data-focus-walk";

/** Number the page's own buttons that can be pressed and return their names. */
function markButtons({ mark, max }: { mark: string; max: number }): string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const node of document.querySelectorAll<HTMLElement>(".v-main button, .v-main [role=button]")) {
    const shown = node.checkVisibility({ visibilityProperty: true }) && node.getBoundingClientRect().width > 0;
    if (!shown || node.closest("[inert]") !== null || node.matches(":disabled") || node.tabIndex < 0 && node.getAttribute("role") === null) continue;
    const name = (node.getAttribute("aria-label") ?? node.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    const key = `${node.className}|${name.replace(/\d+/g, "#")}`;
    if (seen.has(key) || names.length >= max) continue;
    seen.add(key);
    node.setAttribute(mark, String(names.length));
    names.push(name);
  }
  return names;
}

/** Press `button` with the keyboard; true when the focus then fell to the page (and the page was not left). */
async function losesFocus(page: Page, button: Locator): Promise<boolean> {
  await button.focus();
  // A button that cannot take the focus is not a keyboard's button: nothing to lose.
  if (!(await button.evaluate((node) => node === document.activeElement))) return false;
  await page.evaluate(() => void ((window as unknown as { walked: boolean }).walked = true)); // reason: a mark that a reload removes
  await page.keyboard.press("Enter");
  let waited = 0;
  const pressed = await button.elementHandle();
  for (const look of LOOKS_MS) {
    await page.waitForTimeout(look - waited);
    waited = look;
    const lost = await page.evaluate(
      ({ node, early }) => {
        const active = document.activeElement;
        // Early on, an opening dialog has made the page inert and has not taken the focus yet; the later look still asks.
        if (early && node !== null && (node as HTMLElement).closest("[inert]") !== null) return false;
        return (window as unknown as { walked?: boolean }).walked === true && (active === null || active === document.body); // reason: as above
      },
      { node: pressed, early: look !== LOOKS_MS.at(-1) },
    );
    if (lost) return true;
  }
  return false;
}

async function open(page: Page, slug: string): Promise<void> {
  await page.goto(`/#/${slug}`);
  await page.reload();
  await expect(page.locator(".v-main")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

test.use({ viewport: { width: 1280, height: 900 } });

test("the walk sees a button that disables itself and one that removes itself", async ({ page }) => {
  await page.setContent(`
    <div class="v-main">
      <button onclick="this.disabled = true">Disables</button>
      <button onclick="this.remove()">Removes</button>
      <button>Stays</button>
    </div>`);
  const names = await page.evaluate(markButtons, { mark: MARK, max: MAX_BUTTONS });
  expect(names).toEqual(["Disables", "Removes", "Stays"]);
  const lost: boolean[] = [];
  for (const index of names.keys()) lost.push(await losesFocus(page, page.locator(`[${MARK}="${String(index)}"]`)));
  expect(lost).toEqual([true, true, false]);
});

for (const entry of pages) {
  test(`${entry.slug}: no button press leaves the focus on the page`, async ({ page }) => {
    test.setTimeout(300_000);
    await open(page, entry.slug);
    const names = await page.evaluate(markButtons, { mark: MARK, max: MAX_BUTTONS });
    const lost: string[] = [];
    for (const [index, name] of names.entries()) {
      if (index > 0) {
        await open(page, entry.slug);
        await page.evaluate(markButtons, { mark: MARK, max: MAX_BUTTONS });
      }
      const button = page.locator(`[${MARK}="${String(index)}"]`);
      if ((await button.count()) === 0) continue;
      if (await losesFocus(page, button)) lost.push(name);
    }
    expect(lost, `${entry.slug}: pressed, and the focus fell to the page`).toEqual([]);
  });
}
