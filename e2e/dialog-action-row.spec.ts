// B-261206-polish-dialog-action-row: the action row of a dialog is its own block, separated from the body by a visible
// line (a tint alone vanishes in forced colours), and the body sits above it. Measured in a browser on the dialogs page.
import { expect, test, type Locator, type Page } from "@playwright/test";

const BUTTONS = ["Confirm with long labels", "Form with long labels", "Details with long labels"];

async function open(page: Page, width: number, button: string): Promise<Locator> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto("/#/dialogs");
  await page.getByRole("button", { name: button }).click();
  const dialog = page.getByRole("dialog").last();
  await expect(dialog).toBeVisible();
  return dialog;
}

for (const colors of ["none", "active"] as const) {
  for (const width of [360, 1280]) {
    for (const button of BUTTONS) {
      test(`${button} at ${String(width)} px, forced-colors ${colors}: the action row is a separated block`, async ({ page }) => {
        await page.emulateMedia({ forcedColors: colors });
        const dialog = await open(page, width, button);
        const row = dialog.locator(".v-card-actions").first();
        await expect(row).toBeVisible();
        const facts = await row.evaluate((el) => {
          const style = getComputedStyle(el);
          const body = el.parentElement?.querySelector<HTMLElement>(":scope > .v-card-text");
          const bodyStyle = body === null || body === undefined ? undefined : getComputedStyle(body);
          return {
            width: Number.parseFloat(style.borderTopWidth),
            style: style.borderTopStyle,
            color: style.borderTopColor,
            tint: style.backgroundColor,
            bodyTint: bodyStyle?.backgroundColor ?? "",
            rowTop: el.getBoundingClientRect().top,
            bodyBottom: body?.getBoundingClientRect().bottom ?? Number.NaN,
          };
        });
        expect(facts.style).toBe("solid");
        expect(facts.width).toBeGreaterThanOrEqual(1);
        expect(facts.color).not.toBe("rgba(0, 0, 0, 0)");
        expect(facts.bodyBottom).toBeLessThanOrEqual(facts.rowTop + 1);
        if (colors === "none") expect(facts.tint).not.toBe(facts.bodyTint);
      });
    }
  }
}
