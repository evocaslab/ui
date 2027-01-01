// A phone 320 px wide with the text at 200 %: a field's label and a button's words are the whole instruction, so they wrap
// and are never cut (WCAG 1.4.4). jsdom has no layout, so the boxes are measured here.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

const WORDS = ".v-main :is(.ui-field__label, .ui-files__label, .ui-action, .ui-btn)";
// Only pages that render a non-multiselect `.ui-field--filled` (`multi-select-field` uses a stretched button whose
// chips sit at the bottom via flexbox; `file-input` and `action-buttons` have no filled fields).
const FILLED_FIELD_SLUGS = ["form-fields", "select-field", "combobox-field", "quantity-field"] as const;

for (const slug of ["form-fields", "select-field", "multi-select-field", "combobox-field", "quantity-field", "file-input", "action-buttons"]) {
  test(`${slug}: labels and buttons are whole at 320 px with 200 % text`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await openStyled(page, `/#/${slug}`);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    await expect(page.locator(WORDS).first()).toBeAttached();
    const cut = await page.locator(WORDS).evaluateAll((elements) =>
      elements
        // A box 1 px wide is hidden text for screen readers (`hideLabel`).
        .filter((el) => el.clientWidth > 1 && el.checkVisibility() && (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1))
        .map((el) => `${el.className}: ${el.textContent.trim()}`),
    );
    expect(cut).toEqual([]);
  });
}

for (const slug of FILLED_FIELD_SLUGS) {
  test(`${slug}: a filled label that wraps stays above the value`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    // The label moves up on focus; measure where it ends, not a frame on the way.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openStyled(page, `/#/${slug}`);
    await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
    const fields = page.locator(".v-main .ui-field--filled:not(.ui-multiselect)");
    await expect(fields.first()).toBeAttached();
    expect(await fields.count()).toBeGreaterThan(0);
    for (const field of await fields.all()) {
      const control = field.locator(".ui-field__input").first();
      await control.focus();
      const label = await field.locator(".ui-field__label").boundingBox();
      const line = await control.evaluate((el) => el.getBoundingClientRect().top + Number.parseFloat(getComputedStyle(el).paddingTop));
      expect(label).not.toBeNull();
      if (label !== null) expect(label.y + label.height, await field.locator(".ui-field__label").innerText()).toBeLessThanOrEqual(line + 2);
    }
  });
}
