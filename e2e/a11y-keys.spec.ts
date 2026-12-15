// B-261205-a11y-registry-keys-walk: each key a page's registry `keyboard` note names does what the note says.
// The covered lines are listed in `e2e/a11yKeys.ts` (id = the `e2e` text there); tests/a11yKeysTable.test.ts checks
// that every id below has a test and every test has a line.
import { expect, test, type Page } from "@playwright/test";

import { COVERED } from "./a11yKeys";

test.use({ viewport: { width: 1280, height: 900 } });

async function open(page: Page, slug: string): Promise<void> {
  await page.goto(`/#/${slug}`);
  await page.reload();
  await expect(page.locator(".v-main")).toBeVisible();
  await page.waitForLoadState("networkidle");
}

function idOf(key: string): string {
  const cover = COVERED[key];
  if (cover === undefined || !("e2e" in cover)) throw new Error(`no e2e cover for ${key}`);
  return cover.e2e;
}

test(`keys: ${idOf("collapsible:0")}`, async ({ page }) => {
  await open(page, "collapsible");
  const trigger = page.locator(".v-main").getByRole("button", { name: "Plain section" });
  await trigger.focus();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Space");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(trigger).toBeFocused();
});

test(`keys: ${idOf("tabs:0")}`, async ({ page }) => {
  await open(page, "tabs");
  const tabs = page.getByRole("tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("End");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(tabs.nth(2)).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Home");
  await expect(tabs.nth(0)).toHaveAttribute("aria-selected", "true");
});

test(`keys: ${idOf("quantity-field:0")}`, async ({ page }) => {
  await open(page, "quantity-field");
  const input = page.getByRole("textbox", { name: "Flour" }).first();
  await input.focus();
  await expect(input).toHaveValue("250");
  await page.keyboard.press("ArrowUp");
  await expect(input).toHaveValue("300");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await expect(input).toHaveValue("200");
});

test(`keys: ${idOf("banner:0")}`, async ({ page }) => {
  await open(page, "banner");
  const banner = page.locator("[data-demo-state='dismissible']");
  await expect(banner).toBeVisible();
  await banner.getByRole("button", { name: /dismiss/i }).focus();
  await page.keyboard.press("Enter");
  await expect(banner).toBeHidden();
});

test(`keys: ${idOf("chart:0")}`, async ({ page }) => {
  await open(page, "chart");
  const legend = page.locator(".ui-chart-root").first().getByTestId("chart-legend").first();
  await legend.focus();
  await page.keyboard.press("Enter");
  await expect(legend).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Space");
  await expect(legend).toHaveAttribute("aria-pressed", "true");
});

test(`keys: ${idOf("list-views:2")}`, async ({ page }) => {
  await open(page, "list-views");
  await page.locator("summary", { hasText: "Saved views" }).click();
  await page.getByRole("button", { name: "Manage views" }).press("Enter");
  const dialog = page.getByRole("dialog");
  // The dialog takes the focus once it has opened: a key pressed by a script before that is not a user's.
  await expect(page.locator(".v-overlay__content.ui-dialog")).toBeFocused();
  await dialog.getByRole("button", { name: "Rename view Open tasks" }).press("Enter");
  await expect(dialog.getByLabel("New name for Open tasks")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog.getByRole("button", { name: "Rename view Open tasks" })).toBeFocused();
  await page.keyboard.press("Enter");
  await page.keyboard.type("Still open");
  await page.keyboard.press("Enter");
  await expect(dialog.getByRole("button", { name: "Rename view Still open" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test(`keys: ${idOf("number-field:0")}`, async ({ page }) => {
  await open(page, "number-field");
  const guests = page.getByRole("spinbutton", { name: "Guests" });
  await guests.focus();
  await page.keyboard.press("ArrowUp");
  await expect(guests).toHaveValue("3");
  await page.keyboard.press("ArrowDown");
  await expect(guests).toHaveValue("2");
  await page.keyboard.press("PageUp");
  await expect(guests).toHaveValue("12");
  await page.keyboard.press("Home");
  await expect(guests).toHaveValue("1");
  await page.keyboard.press("End");
  await expect(guests).toHaveValue("12");
  await page.keyboard.press("Tab");
  await expect(page.locator(".ui-number").first().getByRole("button", { name: "Decrease" })).toBeFocused();
});

test(`keys: ${idOf("multi-select-field:0")}`, async ({ page }) => {
  await open(page, "multi-select-field");
  const box = page.getByRole("combobox", { name: "Allergens" });
  await box.focus();
  await page.keyboard.press("Enter");
  const list = page.getByRole("dialog", { name: "Allergens" });
  await expect(list.getByRole("checkbox", { name: "Gluten" })).toBeFocused();
  await page.keyboard.press("End");
  await expect(list.getByRole("checkbox", { name: "Tree nuts" })).toBeFocused();
  await page.keyboard.press("Space");
  await expect(box).toContainText("Tree nuts");
  await page.keyboard.press("Home");
  await page.keyboard.press("ArrowDown");
  await expect(list.getByRole("checkbox", { name: "Milk" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(list).toBeHidden();
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(list.getByRole("checkbox", { name: "Tree nuts" })).toBeFocused();
});

test(`keys: ${idOf("multi-select-field:1")}`, async ({ page }) => {
  await open(page, "multi-select-field");
  const box = page.getByRole("combobox", { name: "Allergens" });
  await box.focus();
  await page.keyboard.press("ArrowDown");
  const list = page.getByRole("dialog", { name: "Allergens" });
  await expect(list).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(list).toBeHidden();
  await expect(box).toBeFocused();
  await page.keyboard.press("ArrowDown");
  // Past the last checkbox the focus leaves the field.
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await expect(list).toBeHidden();
});

test(`keys: ${idOf("field-rules:0")}`, async ({ page }) => {
  await open(page, "field-rules");
  const form = page.locator('[data-demo-state="field-rules-form"]');
  const name = form.getByRole("textbox", { name: "Name" });
  const guests = form.getByRole("spinbutton", { name: "Guests" });
  await guests.fill("2");
  await guests.press("Enter");
  await expect(name).toBeFocused();
  await expect(name).toHaveAttribute("aria-invalid", "true");
  await expect(form.locator('p[role="status"]')).toHaveText("Fix the marked fields");
});
