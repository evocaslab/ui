// A focused Vuetify field shows one frame, on the field, never a second box on its inner input: with focus.css or
// base.css, also in an app with its own `:focus-visible` rule and in forced colours. The page is
// demo/vuetify-fields.html; jsdom has no cascade, so the frames are counted here.
import { expect, test, type Page } from "@playwright/test";

const APP_RULE = ":focus-visible { outline: 3px solid rgb(200, 0, 0); outline-offset: 2px; box-shadow: 0 0 0 4px rgb(200, 0, 0); }";
const KINDS = ["text", "select", "autocomplete", "combobox", "textarea"] as const;
const VARIANTS = ["outlined", "filled", "underlined", "solo"] as const;

/**
 * Every frame the focused field draws: an element with an outline, the input's own halo, and an outlined field's
 * thickened border.
 */
const frames = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const focused = document.activeElement;
    const field = focused?.closest(".v-input");
    if (!focused || !field) return ["no field"];
    const found = [...field.querySelectorAll("*")]
      .filter((part) => {
        const style = getComputedStyle(part);
        return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
      })
      .map((part) => `outline ${part.classList[0] ?? part.tagName}`);
    if (getComputedStyle(focused).boxShadow !== "none") found.push("input halo");
    const notch = field.querySelector(".v-field--variant-outlined .v-field__outline__start");
    if (notch && getComputedStyle(notch).borderTopWidth === "3px") found.push("thick border");
    return found;
  });

for (const css of ["focus", "base"]) {
  test(`each Vuetify field reached by keyboard has one focus frame (${css}.css)`, async ({ page }) => {
    await page.goto(`/vuetify-fields.html?css=${css}`);
    await expect(page.locator("[data-field]")).toHaveCount(KINDS.length * VARIANTS.length);
    await page.addStyleTag({ content: APP_RULE });
    for (const variant of VARIANTS) {
      for (const kind of KINDS) {
        const control = page.locator(`[data-field="${variant}-${kind}"] :is(input:not([type="hidden"]), textarea:not([aria-hidden="true"]))`).first();
        // Tab, not focus(): the field is reached as a keyboard user reaches it.
        await page.keyboard.press("Tab");
        await expect(control, `${variant} ${kind}`).toBeFocused();
        const expected = variant === "outlined" ? ["thick border"] : ["outline v-field__outline"];
        await expect.poll(() => frames(page), `${variant} ${kind}`).toEqual(expected);
        await page.emulateMedia({ forcedColors: "active" });
        await expect.poll(() => frames(page), `${variant} ${kind}, forced colours`).toEqual(expected);
        await page.emulateMedia({ forcedColors: "none" });
      }
    }
  });
}
