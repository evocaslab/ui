// B-261205-a11y-registry-keys-walk: the list pages' and nearby pages' registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** The toolbar group (find, views, order, layout, options) that holds the focus. */
function focusedGroup(page: Page): Promise<string | null> {
  return page.evaluate(() => document.activeElement?.closest("[data-group]")?.getAttribute("data-group") ?? null);
}

test(`keys: ${idOf("list-toolbar-parts:0")}`, async ({ page }) => {
  await open(page, "list-toolbar-parts");
  const toolbar = example(page, "ListToolbarPartsExample").locator(".ui-toolbar");
  const search = toolbar.getByRole("searchbox");
  await search.focus();
  // Arrows, Home and End stay with the search box.
  for (const key of ["ArrowRight", "ArrowLeft", "Home", "End"]) {
    await page.keyboard.press(key);
    await expect(search).toBeFocused();
  }
  // The search box is a stop of its own: Tab goes on to the find group's one other stop, then to the next group.
  await page.keyboard.press("Tab");
  expect(await focusedGroup(page)).toBe("find");
  await page.keyboard.press("Tab");
  expect(await focusedGroup(page)).toBe("views");
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(search).toBeFocused();
  // Within a group: Left and Right move, Home and End go to its first and last.
  const layout = toolbar.locator('[data-group="layout"]').getByRole("button");
  const count = await layout.count();
  await layout.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(layout.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(layout.first()).toBeFocused();
  await page.keyboard.press("End");
  await expect(layout.nth(count - 1)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(layout.first()).toBeFocused();
  // One stop per group: Tab leaves at once, and Shift+Tab comes back to the control focused last.
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Tab");
  expect(await focusedGroup(page)).not.toBe("layout");
  await page.keyboard.press("Shift+Tab");
  await expect(layout.nth(1)).toBeFocused();
  // A select and an open panel keep their arrows.
  const add = toolbar.getByRole("combobox", { name: "Add sort level" });
  await add.focus();
  await page.keyboard.press("ArrowLeft");
  await expect(add).toBeFocused();
  const filters = toolbar.getByTestId("filters-button");
  await filters.focus();
  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowRight");
  await expect(filters).toBeFocused();
});

test(`keys: ${idOf("list-toolbar-parts:1")}`, async ({ page }) => {
  await open(page, "list-toolbar-parts");
  const toolbar = example(page, "ListToolbarPartsExample").locator(".ui-toolbar");
  const filters = toolbar.getByTestId("filters-pop");
  const button = toolbar.getByTestId("filters-button");
  await button.focus();
  await page.keyboard.press("Enter");
  await expect(filters).toHaveAttribute("open", "");
  // Tab moves through the panel's fields.
  await page.keyboard.press("Tab");
  await expect(filters.locator(".ui-filters__panel :focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(filters.locator(".ui-filters__panel :focus")).toHaveCount(1);
  await button.focus();
  await page.keyboard.press("Space");
  await expect(filters).not.toHaveAttribute("open", "");
  const columns = toolbar.locator('[data-group="options"] details').filter({ has: page.locator("summary", { hasText: "Columns" }) });
  await columns.locator("summary").focus();
  await page.keyboard.press("Enter");
  await expect(columns).toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(columns).not.toHaveAttribute("open", "");
});

test(`keys: ${idOf("list-table:1")}`, async ({ page }) => {
  await open(page, "list-table");
  const main = example(page, "ListTableExample");
  const handle = main.getByRole("separator", { name: "Resize Title" });
  await handle.focus();
  await expect(handle).toBeFocused();
  const width = (): Promise<string | null> => handle.getAttribute("aria-valuenow");
  const automatic = await width();
  await page.keyboard.press("End");
  await expect(handle).toHaveAttribute("aria-valuenow", "600");
  await page.keyboard.press("ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "590");
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(handle).toHaveAttribute("aria-valuenow", "540");
  await page.keyboard.press("ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "550");
  await page.keyboard.press("Shift+ArrowRight");
  await expect(handle).toHaveAttribute("aria-valuenow", "600");
  await page.keyboard.press("Home");
  await expect(handle).toHaveAttribute("aria-valuenow", "60");
  await page.keyboard.press("Delete");
  await expect.poll(width).toBe(automatic);
});

test(`keys: ${idOf("list-group-edit:0")}`, async ({ page }) => {
  await open(page, "list-group-edit?group=city");
  const main = example(page, "ListGroupEditExample");
  const header = main.locator("[data-group-toggle]").first();
  const rows = main.locator("tbody[data-group]").first().locator("tr.ui-list__row");
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await header.focus();
  await page.keyboard.press("Enter");
  await expect(header).toHaveAttribute("aria-expanded", "false");
  await expect(rows).toHaveCount(0);
  await page.keyboard.press("Space");
  await expect(header).toHaveAttribute("aria-expanded", "true");
  await expect(rows.first()).toBeVisible();
});

test(`keys: ${idOf("list-views:0")}`, async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  await main.locator("summary", { hasText: "Saved views" }).press("Enter");
  const views = main.locator("[data-view-apply]");
  await views.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(views.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(views.first()).toBeFocused();
  const filter = main.getByRole("button", { name: "Saved filter: Open tasks" });
  await filter.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/f\.status=open/);
  await page.keyboard.press("Delete");
  await expect(main.getByRole("button", { name: "Remove", exact: true })).toBeVisible();
  await expect(main.getByRole("button", { name: "Cancel", exact: true })).toBeVisible();
});

test(`keys: ${idOf("list-views:1")}`, async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  const table = main.getByRole("table");
  const search = main.getByRole("searchbox");
  const menu = main.locator("summary", { hasText: "Saved views" });
  const name = main.getByRole("textbox", { name: "View name" });
  const save = main.getByRole("button", { name: "Save current view" });
  await menu.press("Enter");
  await save.press("Enter");
  await expect(name).toBeFocused();
  await name.fill("Whole view");
  await name.press("Enter");
  await expect(save).toBeFocused();
  await expect(main.getByRole("button", { name: "Whole view", exact: true })).toBeVisible();
  // A saved filter holds the search, not the sort: applying it leaves the newer sort alone.
  await search.fill("Task 1");
  await search.press("Enter");
  await expect(page).toHaveURL(/q=Task/);
  await save.press("Enter");
  await name.fill("Only search");
  await main.getByRole("checkbox", { name: "Only search and filters" }).press("Space");
  await main.getByRole("button", { name: "Save current filters" }).press("Enter");
  await search.fill("");
  await search.press("Enter");
  await expect(page).not.toHaveURL(/q=Task/);
  const header = table.getByRole("columnheader", { name: /Status/ });
  await header.getByRole("button").first().press("Enter");
  await expect(header).toHaveAttribute("aria-sort", "ascending");
  await main.getByRole("button", { name: "Saved filter: Only search" }).press("Enter");
  await expect(search).toHaveValue("Task 1");
  await expect(header).toHaveAttribute("aria-sort", "ascending");
});

test(`keys: ${idOf("list-views:7")}`, async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  const header = main.getByRole("columnheader", { name: /Title/ });
  await header.getByRole("button").first().press("Enter");
  await expect(header).toHaveAttribute("aria-sort", /ascending|descending/);
  const filters = main.getByTestId("filters-pop");
  await main.getByTestId("filters-button").press("Enter");
  await expect(filters).toHaveAttribute("open", "");
  await page.keyboard.press("Escape");
  const columns = main.locator('[data-group="options"] details').filter({ has: page.locator("summary", { hasText: "Columns" }) });
  await columns.locator("summary").press("Enter");
  await expect(columns).toHaveAttribute("open", "");
  await columns.locator("summary").press("Enter");
  await main.locator("summary", { hasText: "Saved views" }).press("Enter");
  const name = main.getByRole("textbox", { name: "View name" });
  await main.getByRole("button", { name: "Save current view" }).press("Enter");
  await name.fill("From the keyboard");
  await name.press("Enter");
  await expect(main.getByRole("button", { name: "From the keyboard", exact: true })).toBeVisible();
});

test(`keys: ${idOf("list-export:0")}`, async ({ page }) => {
  await open(page, "list-export");
  const main = example(page, "ListExportExample");
  const button = main.locator("[data-export-csv]");
  const dialog = main.getByRole("dialog", { name: "Export CSV" });
  await button.press("Enter");
  await expect(dialog).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  await page.keyboard.press("Enter");
  await dialog.getByRole("button", { name: "Close" }).press("Enter");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
});

test(`keys: ${idOf("list-export:1")}`, async ({ page }) => {
  await open(page, "list-export");
  const main = example(page, "ListExportExample");
  // 4050 rows: over the inline limit, so a server job.
  await main.getByRole("button", { name: /^Paid only/ }).press("Enter");
  await main.locator("[data-export-csv]").press("Enter");
  await expect(main.getByRole("dialog", { name: "Export CSV" })).toBeFocused();
  await page.keyboard.press("Escape");
  const menu = main.locator("[data-exports-menu]");
  const summary = menu.locator("summary");
  await summary.press("Enter");
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(menu).not.toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  const job = menu.locator("[data-export-job]");
  await expect(job.getByRole("link", { name: "Download" })).toBeVisible();
  await expect(job.getByRole("button", { name: "Delete" })).toBeVisible();
});

test(`keys: ${idOf("selection:0")}`, async ({ page }) => {
  await open(page, "selection");
  const main = example(page, "SelectionExample");
  const box = main.getByRole("checkbox");
  await box.focus();
  await page.keyboard.press("Space");
  await expect(box).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(main.getByRole("button", { name: "Select all 42 matching" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(main.getByRole("button", { name: "Clear the selection" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(main.getByRole("button", { name: "Archive" })).toBeFocused();
});

test(`keys: ${idOf("load-pager:0")}`, async ({ page }) => {
  await open(page, "load-pager");
  const main = example(page, "LoadPagerExample");
  const pager = main.getByRole("navigation").first();
  const next = pager.getByRole("button", { name: /next/i });
  // Page 2, so that "previous" is enabled and takes a stop.
  await next.click();
  await main.getByRole("button", { name: "Error", exact: true }).click();
  await tabTo(page, main.getByRole("button", { name: "Try again" }));
  await page.keyboard.press("Tab");
  await expect(pager.getByRole("button", { name: /previous/i })).toBeFocused();
  await tabTo(page, next);
  await page.keyboard.press("Tab");
  await expect(main.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(main.getByRole("button", { name: "Load more" })).toBeFocused();
});

test(`keys: ${idOf("list-helpers:1")}`, async ({ page }) => {
  await open(page, "list-helpers");
  const main = example(page, "ListHelpersExample");
  const toggle = main.getByRole("group", { name: "Layout" });
  const table = main.getByRole("table");
  // Sort header: Enter flips it.
  const age = table.getByRole("columnheader", { name: /Age/ });
  await tabTo(page, age.getByRole("button"));
  await page.keyboard.press("Enter");
  await expect(age).toHaveAttribute("aria-sort", "ascending");
  await page.keyboard.press("Space");
  await expect(age).toHaveAttribute("aria-sort", "descending");
  // A row action.
  const action = table.getByRole("button", { name: "Open Alex Kim" });
  await tabTo(page, action);
  await page.keyboard.press("Enter");
  await expect(main.getByRole("status").filter({ hasText: "Opened Alex Kim" })).toBeVisible();
  // Sort chips: Space on the chip flips its direction.
  const chip = main.getByRole("group", { name: "Sort by" }).getByRole("button").first();
  const before = await chip.getAttribute("title");
  await tabTo(page, chip, "Shift+Tab");
  await page.keyboard.press("Space");
  await expect(chip).not.toHaveAttribute("title", before ?? "");
  // The layout switch.
  const cards = toggle.getByRole("button", { name: "Cards" });
  await tabTo(page, cards, "Shift+Tab");
  await page.keyboard.press("Enter");
  await expect(cards).toHaveAttribute("aria-pressed", "true");
  await toggle.getByRole("button", { name: "Table" }).press("Space");
  // On a phone the row actions are a menu: Escape closes it and returns to its trigger.
  await page.setViewportSize({ width: 390, height: 844 });
  const menu = table.locator("details.ui-rowactions").first();
  const trigger = menu.locator("summary");
  await trigger.press("Enter");
  await expect(menu).toHaveAttribute("open", "");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Escape");
  await expect(menu).not.toHaveAttribute("open", "");
  await expect(trigger).toBeFocused();
});

// ---- nearby pages: notices, buttons and links ----

test(`keys: ${idOf("error-snack:0")}`, async ({ page }) => {
  await open(page, "error-snack");
  const main = example(page, "ErrorSnackExample");
  const cause = main.getByRole("button", { name: "Cause an error" });
  const message = page.getByText("The order could not be saved: the server did not answer.", { exact: true });
  const close = page.getByRole("button", { name: "Close", exact: true });
  for (const key of ["Enter", "Space"]) {
    await cause.press("Enter");
    await expect(message).toBeVisible();
    await tabTo(page, close);
    await page.keyboard.press(key);
    await expect(message).toBeHidden();
  }
});

test(`keys: ${idOf("stale-tab-notice:0")}`, async ({ page }) => {
  await open(page, "stale-tab-notice");
  const main = example(page, "StaleTabNoticeExample");
  const simulate = main.getByRole("button", { name: "Simulate a newer version on the server" });
  const refresh = main.getByRole("button", { name: "Refresh", exact: true });
  const dismiss = main.getByRole("button", { name: "Dismiss" });
  await refresh.focus();
  await page.keyboard.press("Tab");
  await expect(dismiss).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(refresh).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(main.getByText("Refreshed 1 times.")).toBeVisible();
  await simulate.press("Enter");
  await refresh.press("Space");
  await expect(main.getByText("Refreshed 2 times.")).toBeVisible();
  await simulate.press("Enter");
  await dismiss.press("Enter");
  await expect(refresh).toHaveCount(0);
});

test(`keys: ${idOf("recovery-codes:0")}`, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "recovery-codes");
  const main = example(page, "RecoveryCodesExample");
  const copy = main.getByRole("button", { name: "Copy the codes" });
  const download = main.getByRole("button", { name: /^Download/ });
  await copy.focus();
  await page.keyboard.press("Enter");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("4f8k-29xa");
  await page.evaluate(() => navigator.clipboard.writeText(""));
  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toContain("4f8k-29xa");
  await page.keyboard.press("Tab");
  await expect(download).toBeFocused();
  for (const key of ["Enter", "Space"]) {
    const saved = page.waitForEvent("download");
    await page.keyboard.press(key);
    await saved;
  }
});

test(`keys: ${idOf("refresh:0")}`, async ({ page }) => {
  await open(page, "refresh");
  const main = example(page, "RefreshExample");
  const button = main.getByRole("button", { name: "Refresh", exact: true });
  const select = main.getByRole("combobox");
  await button.focus();
  await page.keyboard.press("Tab");
  await expect(select).toBeFocused();
  const before = await select.inputValue();
  await page.keyboard.press("ArrowDown");
  await expect(select).not.toHaveValue(before);
  await page.keyboard.press("ArrowUp");
  await expect(select).toHaveValue(before);
});

test(`keys: ${idOf("external-link:0")}`, async ({ page, context }) => {
  // The link leaves the demo: answer it here so the test needs no network.
  await context.route("https://github.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>there</title>" }));
  await open(page, "external-link");
  const link = example(page, "ExternalLinkExample").getByRole("link", { name: "GitHub (opens in a new tab)", exact: true });
  await tabTo(page, link);
  const opened = context.waitForEvent("page");
  await page.keyboard.press("Enter");
  await expect(await opened).toHaveURL("https://github.com/evocaslab/ui");
});

test(`keys: ${idOf("paging:0")}`, async ({ page }) => {
  await open(page, "paging");
  const pager = example(page, "PagingExample").getByRole("navigation", { name: "Pages" });
  const next = pager.getByRole("button", { name: "Next" });
  await tabTo(page, next);
  await page.keyboard.press("Enter");
  await expect(pager.getByRole("button", { name: "2", exact: true })).toHaveAttribute("aria-current", "page");
});

// ---- the chart frame and the zoom box ----

test(`keys: ${idOf("zoom-box:0")}`, async ({ page }) => {
  await open(page, "zoom-box");
  const main = example(page, "ZoomBoxExample");
  const out = main.getByTestId("zoom-out");
  const zoomIn = main.getByTestId("zoom-in");
  const reset = main.getByTestId("zoom-reset");
  const level = main.getByTestId("zoom-level");
  await out.focus();
  await page.keyboard.press("Tab");
  await expect(zoomIn).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(level).toHaveText("125 %");
  await page.keyboard.press("Space");
  await expect(level).toHaveText("156 %");
  await page.keyboard.press("Tab");
  await expect(reset).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(main.getByTestId("zoom-box")).toBeFocused();
  await out.press("Enter");
  await expect(level).toHaveText("125 %");
  await out.press("Space");
  await expect(level).toHaveText("100 %");
  await zoomIn.press("Enter");
  await reset.press("Enter");
  await expect(level).toHaveText("100 %");
  await zoomIn.press("Enter");
  await reset.press("Space");
  await expect(level).toHaveText("100 %");
});

test(`keys: ${idOf("chart-frame:0")}`, async ({ page }) => {
  await open(page, "chart-frame");
  const main = example(page, "ChartFrameExample");
  const toolbar = main.getByRole("button", { name: "Last 6 weeks" });
  const fit = main.getByTestId("chart-fit");
  const reset = main.getByTestId("chart-reset");
  await toolbar.focus();
  await page.keyboard.press("Tab");
  await expect(fit).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(fit).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(fit).toHaveAttribute("aria-pressed", "false");
  for (const key of ["Enter", "Space"]) {
    await toolbar.press(key);
    await expect(toolbar).toBeDisabled();
    await fit.focus();
    await page.keyboard.press("Tab");
    await expect(reset).toBeFocused();
    await page.keyboard.press(key);
    await expect(reset).toHaveCount(0);
    await expect(toolbar).toBeEnabled();
  }
});
