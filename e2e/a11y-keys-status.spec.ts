// B-261205-a11y-registry-keys-walk: the status, help and dashboard pages' registry `keyboard` notes, key by key.
// The covered lines are listed in `e2e/a11yKeys.ts`; tests/a11yKeysTable.test.ts checks ids and tests match.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { example, idOf, open, tabTo } from "./a11yKeysPage";

test.use({ viewport: { width: 1280, height: 900 } });

/** Tab once: the next stop of the tab order is `target`. */
async function next(page: Page, target: Locator): Promise<void> {
  await page.keyboard.press("Tab");
  await expect(target).toBeFocused();
}

test(`keys: ${idOf("activity:0")}`, async ({ page }) => {
  await open(page, "activity");
  const log = example(page, "ActivityExample").locator("#activity-log");
  const radios = log.getByRole("radio");
  await radios.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(radios.nth(1)).toBeChecked();
  await expect(radios.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(radios.first()).toBeChecked();
  // One stop: Tab leaves the whole group.
  await next(page, log.getByRole("button", { name: "Copy log" }));
  await next(page, log.getByRole("button", { name: "Dismiss all errors" }));
  await next(page, log.getByRole("button", { name: "Clear" }));
  await next(page, log.getByRole("button", { name: /^Dismiss/ }).last());
  const summary = log.locator("summary").filter({ visible: true }).first();
  const details = summary.locator("xpath=..");
  await tabTo(page, summary);
  await page.keyboard.press("Enter");
  await expect(details).toHaveAttribute("open", "");
  await page.keyboard.press("Space");
  await expect(details).not.toHaveAttribute("open", "");
});

test(`keys: ${idOf("activity:1")}`, async ({ page }) => {
  await open(page, "activity");
  const main = example(page, "ActivityExample");
  const bar = main.getByRole("button", { name: /^Activity \(/ });
  await main.getByRole("button", { name: "Error", exact: true }).focus();
  // Straight from the last button before the bar to the control in its end slot.
  await next(page, bar);
  await next(page, main.locator("#activity-log").getByRole("radio").first());
});

test(`keys: ${idOf("error-pages:0")}`, async ({ page }) => {
  await open(page, "error-pages");
  const main = example(page, "ErrorPagesExample");
  const kind = (name: string): Locator => main.getByRole("button", { name, exact: true });
  const support = main.getByRole("link", { name: "Contact support" });
  await kind("error").press("Enter");
  const retry = main.getByRole("button", { name: /try again|retry/i });
  await tabTo(page, retry);
  await page.keyboard.press("Enter");
  await expect(main.locator("p", { hasText: /^retry$/ })).toBeVisible();
  await tabTo(page, support);
  await kind("not-found").press("Enter");
  const home = main.getByRole("button", { name: /home/i });
  await tabTo(page, home);
  await page.keyboard.press("Enter");
  await expect(main.locator("p", { hasText: /^home$/ })).toBeVisible();
  await tabTo(page, support);
});

test(`keys: ${idOf("help-hint:1")}`, async ({ page }) => {
  await open(page, "help-hint");
  const button = example(page, "HelpHintExample").getByRole("button", { name: "About Due date" });
  const bubble = page.getByRole("tooltip").filter({ hasText: "The day the task should be finished", visible: true });
  // What a parent dialog or panel would hear.
  await page.evaluate(() => {
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") document.body.dataset["escapes"] = `${document.body.dataset["escapes"] ?? ""}x`;
    });
  });
  const heard = page.locator("body");
  await button.focus();
  for (const key of ["Enter", "Space"]) {
    await page.keyboard.press(key);
    await expect(bubble).toBeVisible();
    await page.keyboard.press(key);
    await expect(bubble).toBeHidden();
  }
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(bubble).toBeHidden();
  await expect(heard).not.toHaveAttribute("data-escapes", /x/);
  await page.keyboard.press("Escape");
  await expect(heard).toHaveAttribute("data-escapes", "x");
});

test(`keys: ${idOf("screen-guide:0")}`, async ({ page }) => {
  await open(page, "screen-guide");
  const main = example(page, "ScreenGuideExample");
  const hide = main.getByRole("button", { name: /^Hide/ });
  const show = main.locator(".ui-guide__show");
  await hide.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, hide);
  await tabTo(page, main.getByRole("link", { name: "Read the full guide" }));
  for (const key of ["Enter", "Space"]) {
    await hide.focus();
    await page.keyboard.press(key);
    await expect(show).toBeFocused();
    await show.press("Enter");
  }
});

test(`keys: ${idOf("screen-guide:1")}`, async ({ page }) => {
  await open(page, "screen-guide");
  const main = example(page, "ScreenGuideExample");
  const panel = main.locator(".ui-guide__panel");
  for (const key of ["Enter", "Space"]) {
    await main.getByRole("button", { name: /^Hide/ }).press("Enter");
    await expect(main.locator(".ui-guide__show")).toBeFocused();
    await page.keyboard.press(key);
    await expect(panel).toBeFocused();
  }
});

test(`keys: ${idOf("dashboard-parts:0")}`, async ({ page }) => {
  await page.clock.install();
  await open(page, "dashboard-parts");
  const main = example(page, "DashboardPartsExample");
  const chips = main.getByRole("group", { name: "Filter by status" }).getByRole("button");
  await chips.first().focus();
  await next(page, chips.nth(1));
  await page.keyboard.press("Enter");
  await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(chips.nth(1)).toHaveAttribute("aria-pressed", "false");
  await next(page, chips.nth(2));
  // While busy the covered content is out of reach: the clock is stopped, so it stays busy.
  await page.clock.pauseAt(Date.now() + 60_000);
  const save = main.getByRole("button", { name: "Save" });
  await save.press("Enter");
  await expect(main.locator("[inert]").getByRole("button", { name: "Save" })).toHaveCount(1);
  await chips.nth(2).focus();
  await page.keyboard.press("Tab");
  await expect(save).not.toBeFocused();
  await save.focus();
  await expect(save).not.toBeFocused();
});

test(`keys: ${idOf("dashboard-parts:1")}`, async ({ page }) => {
  await open(page, "dashboard-parts");
  const main = example(page, "DashboardPartsExample");
  const card = main.locator("button[aria-pressed]", { hasText: "filter the list" }).nth(1);
  await card.focus();
  await expect(card).toHaveAttribute("aria-pressed", "false");
  await page.keyboard.press("Enter");
  await expect(card).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Space");
  await expect(card).toHaveAttribute("aria-pressed", "false");
  const link = main.getByRole("link", { name: /All orders/ });
  await link.focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#\/?orders$/);
});

test(`keys: ${idOf("quadrant-board:0")}`, async ({ page }) => {
  await open(page, "quadrant-board");
  const board = example(page, "QuadrantBoardExample");
  const item = board.locator(".ui-quad__item", { hasText: "Fix the invoice bug" });
  const done = item.getByRole("checkbox");
  await done.focus();
  await page.keyboard.press("Space");
  await expect(done).toBeChecked();
  const moves = item.getByRole("button");
  for (const index of [0, 1, 2]) await next(page, moves.nth(index));
  const add = board.locator('[data-quadrant-add="do"]');
  await next(page, add);
  await page.keyboard.press("Enter");
  await expect(board.getByRole("button", { name: "Move to Plan: New task 4" })).toBeVisible();
  await add.focus();
  await page.keyboard.press("Space");
  await expect(board.getByRole("button", { name: "Move to Plan: New task 5" })).toBeVisible();
  await moves.first().press("Enter");
  const planned = board.locator(".ui-quad__item", { hasText: "Fix the invoice bug" });
  await expect(planned.getByRole("button", { name: /^Move to Do now/ })).toBeVisible();
  await planned.getByRole("button", { name: /^Move to Do now/ }).press("Space");
  await expect(planned.getByRole("button", { name: /^Move to Plan/ })).toBeVisible();
});

test(`keys: ${idOf("copy-time:0")}`, async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await open(page, "copy-time");
  const main = example(page, "CopyAndTimeExample");
  const copy = main.getByRole("button", { name: /invite link/ });
  const clipboard = (): Promise<string> => page.evaluate(() => navigator.clipboard.readText());
  await copy.focus();
  await page.keyboard.press("Shift+Tab");
  await tabTo(page, copy);
  for (const key of ["Enter", "Space"]) {
    await page.evaluate(() => navigator.clipboard.writeText(""));
    await page.keyboard.press(key);
    await expect.poll(clipboard).toBe("https://app.example.com/invite/9f2c");
    await expect(copy).toBeFocused();
  }
  await tabTo(page, main.locator("time.ui-time").first());
});

test(`keys: ${idOf("copy-time:1")}`, async ({ page }) => {
  await open(page, "copy-time");
  const main = example(page, "CopyAndTimeExample");
  const time = main.locator("time.ui-time").first();
  // The bubble of this time only: the next stop is another time with its own.
  const bubble = time.locator("xpath=..").getByRole("tooltip").filter({ visible: true });
  await time.focus();
  await expect(bubble).toContainText(/\d{2}:\d{2}/);
  await page.keyboard.press("Escape");
  await expect(bubble).toHaveCount(0);
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(bubble).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(time).not.toBeFocused();
  await expect(bubble).toHaveCount(0);
});
