// B-261205-a11y-registry-keys-walk: the data pages' registry `keyboard` notes (lists and the activity log), key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Locator } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** The row is wholly between the sticky header and the box's bottom edge (sideways it is wider than the box). */
const shownInBox = (row: Locator): Promise<boolean> =>
  row.evaluate((node) => {
    const box = node.closest(".ui-list__scroll");
    const head = box?.querySelector("thead th");
    if (box === null || head === null || head === undefined) return false;
    const own = node.getBoundingClientRect();
    return own.top >= head.getBoundingClientRect().bottom - 1 && own.bottom <= box.getBoundingClientRect().bottom + 1;
  });

const offset = (box: Locator, axis: "scrollLeft" | "scrollTop"): Promise<number> => box.evaluate((node, key) => node[key], axis);

/** Tab to a sticky table's scroll box: Left and Right scroll it, Up and Down (and j / k) move the row in view. */
async function scrollBoxKeys(box: Locator): Promise<void> {
  const page = box.page();
  await box.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, box);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => offset(box, "scrollLeft")).toBeGreaterThan(0);
  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => offset(box, "scrollLeft")).toBe(0);
  const rows = box.locator("tbody .ui-list__row");
  await page.keyboard.press("ArrowDown");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(rows.first()).toBeFocused();
  // Far past the box's height: the focused row stays inside it.
  for (let step = 0; step < 25; step += 1) await page.keyboard.press("j");
  const focused = box.locator('.ui-list__row[data-focused="true"]');
  await expect(focused).toBeFocused();
  await expect.poll(() => offset(box, "scrollTop")).toBeGreaterThan(0);
  await expect.poll(() => shownInBox(focused)).toBe(true);
  await page.keyboard.press("k");
  await expect(focused).toBeFocused();
  await expect.poll(() => shownInBox(focused)).toBe(true);
}

// Each table is wider than its box. A list box under 600 px shows cards, so the tickets table keeps a window that
// leaves it more than that, and gets a minimum width: whether its own columns overflow depends on fonts and data.
test(`keys: ${idOf("list-table:0")}`, async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await open(page, "list-table");
  const box = example(page, "ListTableExample").locator(".ui-list__scroll");
  await box.locator("table").evaluate((table) => {
    table.style.minWidth = "900px";
  });
  await scrollBoxKeys(box);
});

test(`keys: ${idOf("list-performance:0")}`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 900 });
  await open(page, "list-performance");
  await scrollBoxKeys(example(page, "ListPerformanceExample").locator(".ui-list__scroll"));
});

test(`keys: ${idOf("list-views:4")}`, async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  const list = main.getByRole("group", { name: "Tasks", exact: true });
  const rows = list.locator("tbody .ui-list__row");
  const boxes = rows.locator('input[type="checkbox"]');
  await list.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, list);
  await page.keyboard.press("j");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("j");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("x");
  await expect(boxes.first()).toBeChecked();
  await page.keyboard.press("x");
  await expect(boxes.first()).not.toBeChecked();
  await page.keyboard.press("Enter");
  await expect(main.getByText("Opened Task 1", { exact: true })).toBeVisible();
  await boxes.nth(1).click();
  await boxes.nth(3).click({ modifiers: ["Shift"] });
  for (const index of [1, 2, 3]) await expect(boxes.nth(index)).toBeChecked();
  await expect(boxes.nth(4)).not.toBeChecked();
  // Not while typing in a field: the field keeps its own select-all.
  const search = main.getByRole("searchbox").first();
  await search.focus();
  await page.keyboard.press("Control+a");
  await expect(boxes.nth(4)).not.toBeChecked();
  await rows.first().focus();
  await page.keyboard.press("Control+a");
  for (let index = 0; index < 8; index += 1) await expect(boxes.nth(index)).toBeChecked();
  await page.keyboard.press("Escape");
  await expect(boxes.first()).not.toBeChecked();
  await page.keyboard.press("Meta+a");
  await expect(boxes.nth(7)).toBeChecked();
});

test(`keys: ${idOf("list-views:5")}`, async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  const list = main.getByRole("group", { name: "Tasks", exact: true });
  const rows = list.locator("tbody .ui-list__row");
  const search = main.getByRole("searchbox").first();
  await list.focus();
  await page.keyboard.press("/");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("");
  // Escape closes an open menu first, then clears the selection.
  await rows.first().focus();
  await page.keyboard.press("j");
  await page.keyboard.press("x");
  const box = rows.first().locator('input[type="checkbox"]');
  await expect(box).toBeChecked();
  const menu = main.getByTestId("filters-pop");
  await main.getByTestId("filters-button").focus();
  await page.keyboard.press("Enter");
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await expect(box).toBeChecked();
  await rows.first().focus();
  await page.keyboard.press("Escape");
  await expect(box).not.toBeChecked();
  // ? shows the shortcut list; Escape or Close returns the focus.
  await rows.first().focus();
  const help = page.getByRole("dialog", { name: "Keyboard shortcuts" });
  await page.keyboard.press("?");
  await expect(help).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(help).toBeHidden();
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("?");
  const close = help.getByRole("button", { name: "Close" });
  await tabTo(page, close);
  await page.keyboard.press("Enter");
  await expect(help).toBeHidden();
  await expect(rows.first()).toBeFocused();
});

test(`keys: ${idOf("audit-log:0")}`, async ({ page }) => {
  await open(page, "audit-log");
  const main = example(page, "AuditLogExample");
  const search = main.getByRole("searchbox");
  const filters = main.getByTestId("filters-button");
  const panel = main.getByTestId("filters-pop");
  await search.focus();
  await page.keyboard.press("Tab");
  await expect(filters).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(panel).toHaveAttribute("open", "");
  // Each facet option cycles is, is not, off with Enter or Space; the time range is after them.
  const option = panel.locator(".ui-filters__facet").first();
  await tabTo(page, option);
  for (const [key, state] of [["Enter", "is"], ["Space", "not"], ["Enter", "off"]] as const) {
    await page.keyboard.press(key);
    await expect(option).toHaveAttribute("data-state", state);
    await expect(option).toBeFocused();
  }
  await tabTo(page, panel.getByRole("combobox"));
  await page.keyboard.press("Escape");
  await expect(panel).not.toHaveAttribute("open", "");
  await expect(filters).toBeFocused();
  const row = main.locator("tbody .ui-list__row").first();
  await tabTo(page, row.getByRole("button", { name: /details/i }));
  // The row controls share one Tab stop: Right moves from the details button to the item link.
  await page.keyboard.press("ArrowRight");
  await expect(row.getByRole("link")).toBeFocused();
});

test(`keys: ${idOf("audit-log:2")}`, async ({ page }) => {
  await open(page, "audit-log");
  const rows = example(page, "AuditLogExample").locator("tbody .ui-list__row");
  await rows.first().getByRole("button", { name: /details/i }).focus();
  await page.keyboard.press("j");
  await expect(rows.first()).toBeFocused();
  await page.keyboard.press("j");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press("k");
  await expect(rows.first()).toBeFocused();
});
