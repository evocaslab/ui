// A focused field shows one ring, on its box, also in a page whose own rule rings every input. jsdom has no cascade for
// the components' CSS, so the rings are counted here.
import { expect, test, type Locator } from "@playwright/test";

import { openStyled } from "./styled";

const HOST = ":is(input, textarea, select, button, [tabindex]):focus-visible { outline: 3px solid rgb(200, 0, 0); outline-offset: 2px; }";

/** The parts of the control's field that draw an outline, by their first class. */
const rings = (control: Locator): Promise<string[]> =>
  control.evaluate((element) => {
    const field = element.closest(".ui-field");
    if (field === null) return ["no field"];
    return [field, ...field.querySelectorAll("*")]
      .filter((part) => {
        const style = getComputedStyle(part);
        return style.outlineStyle !== "none" && Number.parseFloat(style.outlineWidth) > 0;
      })
      .map((part) => part.classList[0] ?? part.tagName);
  });

for (const [name, slug, selector] of [
  ["a text field", "form-fields", "input.ui-field__input"],
  ["a multiline field", "form-fields", "textarea.ui-field__input"],
  ["a select field", "select-field", "select.ui-field__input"],
  ["a combobox field", "combobox-field", "input.ui-combobox__input"],
] as const) {
  test(`${name} has one focus ring, on its box, whatever the page's own rule`, async ({ page }) => {
    await openStyled(page, `/#/${slug}`);
    await page.addStyleTag({ content: HOST });
    const control = page.locator(`${selector}:enabled`).first();
    await control.focus();
    expect(await rings(control)).toEqual(["ui-field__box"]);
    await page.emulateMedia({ forcedColors: "active" });
    expect(await rings(control)).toEqual(["ui-field__box"]);
  });
}

test("a button at the end of a field rings alone", async ({ page }) => {
  await openStyled(page, "/#/form-fields");
  const toggle = page.locator(".ui-field__box .ui-field__toggle:enabled").first();
  await toggle.focus();
  // Focus from the keyboard: Shift+Tab to the input and back.
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(toggle).toBeFocused();
  expect(await rings(toggle)).toEqual(["ui-field__toggle"]);
});
