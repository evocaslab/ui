// B-261205-a11y-registry-keys-walk: the template field's registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test } from "@playwright/test";

import { example, idOf, open } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

test(`keys: ${idOf("template-field:1")}`, async ({ page }) => {
  await open(page, "template-field");
  const main = example(page, "TemplateFieldExample");
  const area = main.getByRole("textbox", { name: "Message template" });
  const customer = main.locator('[data-field="customer"]');
  await area.fill("");
  await customer.focus();
  await page.keyboard.press("Enter");
  await expect(area).toHaveValue("{{ customer }}");
  await expect(area).toBeFocused();
  await customer.focus();
  await page.keyboard.press("Space");
  await expect(area).toHaveValue("{{ customer }}{{ customer }}");
  await expect(area).toBeFocused();
  await area.fill("");
  const search = main.getByRole("searchbox");
  await search.fill("note");
  await search.press("Enter");
  await expect(area).toHaveValue("{{ note }}");
});

test(`keys: ${idOf("template-field:2")}`, async ({ page }) => {
  await open(page, "template-field");
  const main = example(page, "TemplateFieldExample");
  const area = main.getByRole("textbox", { name: "Message template" });
  await area.fill("Hi\n{{ custmer }}");
  const mistake = main.getByRole("button", { name: /Unknown placeholder/u });
  for (const key of ["Enter", "Space"]) {
    await area.evaluate((node: HTMLTextAreaElement) => node.setSelectionRange(0, 0));
    await mistake.focus();
    await page.keyboard.press(key);
    await expect(area).toBeFocused();
    expect(await area.evaluate((node: HTMLTextAreaElement) => node.selectionStart)).toBe(6);
  }
});
