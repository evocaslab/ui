// Dialogs with ~35-character Ukrainian labels fit a phone and a tablet (B-261124-dialog-fit-browser-check): in
// UiConfirmDialog (with an alt action), UiFormDialog, UiDetailsDialog and DiscardDialog no element is wider than its
// box. jsdom has no layout, so the boxes are measured here, on the LongLabelDialogsExample of the dialogs page.
import { expect, test, type Locator, type Page } from "@playwright/test";

const WIDTHS = [360, 480, 768];

/** Elements inside the dialog whose content runs past their own box (1 px of rounding allowed). */
async function overflowing(dialog: Locator): Promise<string[]> {
  return dialog.evaluate((root) =>
    [root, ...root.querySelectorAll<HTMLElement>("*")]
      .filter((el) => el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1)
      .map((el) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")} ${String(el.scrollWidth)}>${String(el.clientWidth)}`),
  );
}

async function open(page: Page, width: number, button: string): Promise<Locator> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#/dialogs");
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog").last();
  await expect(dialog).toBeVisible();
  return dialog;
}

for (const width of WIDTHS) {
  test.describe(`at ${String(width)} px`, () => {
    test("UiConfirmDialog with an alt action fits", async ({ page }) => {
      const dialog = await open(page, width, "Confirm with long labels");
      await expect(dialog.getByRole("button", { name: "Підтвердити ключем доступу пристрою" })).toBeVisible();
      expect(await overflowing(dialog)).toEqual([]);
    });

    test("UiFormDialog fits", async ({ page }) => {
      const dialog = await open(page, width, "Form with long labels");
      await expect(dialog.getByRole("button", { name: "Зберегти всі зміни в налаштуваннях" })).toBeVisible();
      expect(await overflowing(dialog)).toEqual([]);
    });

    test("UiDetailsDialog fits", async ({ page }) => {
      const dialog = await open(page, width, "Details with long labels");
      await expect(dialog.getByRole("button", { name: "Відкрити повну історію змін запису" })).toBeVisible();
      expect(await overflowing(dialog)).toEqual([]);
    });

    test("DiscardDialog fits", async ({ page }) => {
      const form = await open(page, width, "Form with long labels");
      await form.getByLabel("Ім'я відповідальної особи").fill("Ірина");
      await form.getByRole("button", { name: "Скасувати та закрити без збереження" }).click();
      const discard = page.getByTestId("discard-dialog");
      await expect(discard).toBeVisible();
      await expect(discard.getByRole("button", { name: "Відкинути всі незбережені зміни" })).toBeVisible();
      expect(await overflowing(discard)).toEqual([]);
    });
  });
}
