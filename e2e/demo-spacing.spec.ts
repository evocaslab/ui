import { expect, test, type Locator, type Page } from "@playwright/test";

// Box checks for the layout faults a pass over every demo page found: touching blocks, a link off its button's line,
// blank segments on a phone, and library buttons wearing the demo's plain-button shape.

async function open(page: Page, slug: string, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`/#/${slug}`);
  const frame = page.locator(".example-frame").first();
  await expect(frame).toBeVisible();
  return frame;
}

async function box(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const found = await locator.boundingBox();
  if (found === null) throw new Error("no box");
  return found;
}

const below = async (upper: Locator, lower: Locator): Promise<number> => (await box(lower)).y - ((await box(upper)).y + (await box(upper)).height);

const gapBetween = async (one: Locator, two: Locator): Promise<number> => {
  const a = await box(one);
  const b = await box(two);
  return Math.max(b.x - (a.x + a.width), a.x - (b.x + b.width), b.y - (a.y + a.height), a.y - (b.y + b.height));
};

// Neighbours that touched (or had no line between them) on a demo page: [page, one, the other].
const APART: readonly (readonly [string, string, string])[] = [
  ["load-pager", 'button:text-is("Pending")', 'button:text-is("Error")'],
  ["busy-scroll-dialog", 'button:text-is("Fast save")', 'button:text-is("Slow save")'],
  ["sign-in-flow", 'button:text-is("Authenticator")', 'button:text-is("Passkey")'],
  ["problem-report", 'button:text-is("Report a problem")', 'button:text-is("Cause an error")'],
  ["credentials", '[style*="justify-items"] > :nth-child(1)', '[style*="justify-items"] > :nth-child(2)'],
  ["totp-setup", ".ui-totp-bare-host > :first-child", ".ui-totp-bare-host > button"],
  ["start-page", '[style*="margin-block-end"]', '[style*="margin-block-end"] + *'],
  ["second-factor", '[style*="display: grid"] > :nth-child(1)', '[style*="display: grid"] > :nth-child(2)'],
  ["quantity-field", '[data-demo-state="quantity-disabled"]', '[data-demo-state="quantity-disabled"] + *'],
  ["file-input", '[data-demo-state="file-input-disabled"]', '[data-demo-state="file-input-busy"]'],
  ["form-draft", 'button:has-text("Save and close")', 'button:has-text("Cancel")'],
  ["form-guard", 'button:has-text("Save")', 'a:text-is("Leave this page")'],
  ["action-buttons", "li:nth-child(1) button >> nth=-1", "li:nth-child(2) button >> nth=-1"],
  ["list-toolbar-parts", '[data-group="layout"] button:text-is("Table") >> nth=-1', '[data-group="layout"] button:text-is("Cards") >> nth=-1'],
];

for (const [slug, one, two] of APART) {
  test(`${slug}: neighbouring controls do not touch`, async ({ page }) => {
    await open(page, slug, 1280);
    const frames = page.locator(".example-frame");
    expect(await gapBetween(frames.locator(one).first(), frames.locator(two).first())).toBeGreaterThanOrEqual(4);
  });
}

test("Got it in the what's new card has space above it", async ({ page }) => {
  const frame = await open(page, "version", 1280);
  await expect(frame.locator(".ui-whatsnew__done")).toHaveCSS("margin-top", "12px");
  await expect(frame.locator(".ui-version__flag")).toHaveCSS("display", "inline-block");
});

test("an export group used outside a list toolbar keeps its buttons off the border", async ({ page }) => {
  await open(page, "list-export", 1280);
  const group = page.locator(".example-frame .ui-export").first();
  expect((await box(group.locator("button").first())).x - (await box(group)).x).toBeGreaterThanOrEqual(4);
});

test("a plain button in the page header's actions takes no demo margin", async ({ page }) => {
  const frame = await open(page, "page-header", 1280);
  await expect(frame.getByRole("button", { name: "Rename" })).toHaveCSS("margin-bottom", "0px");
});

test("the two parts of a date and time field do not touch", async ({ page }) => {
  const frame = await open(page, "date-color-fields", 360);
  // The page shows more than one of these fields (a live one and a disabled one): measure the first.
  const parts = frame.locator(".ui-datetime").first().locator(":scope > *");
  await expect(parts).toHaveCount(2);
  expect(await below(parts.first(), parts.nth(1))).toBeGreaterThanOrEqual(8);
});

test("language segments without an icon keep their text on a phone", async ({ page }) => {
  const frame = await open(page, "locale", 360);
  const text = frame.locator(".ui-choice--segmented .ui-choice__segtext").first();
  expect((await box(text)).width).toBeGreaterThan(10);
});

test("theme segments with an icon still show the icon only on a phone", async ({ page }) => {
  const frame = await open(page, "theme", 360);
  const text = frame.locator(".ui-choice--segmented .ui-choice__segtext").first();
  expect((await box(text)).width).toBeLessThanOrEqual(1);
});

test("an error page's extra link sits on the button's centre line", async ({ page }) => {
  const frame = await open(page, "error-pages", 1280);
  const centre = async (locator: Locator): Promise<number> => (await box(locator)).y + (await box(locator)).height / 2;
  const actions = frame.locator(".ui-error-page__actions");
  expect(Math.abs((await centre(actions.locator(".ui-btn").first())) - (await centre(actions.locator("a"))))).toBeLessThanOrEqual(1);
});

test("Layout and Layout options are two toolbar groups with the toolbar's gap", async ({ page }) => {
  const frame = await open(page, "list-toolbar-parts", 1280);
  const toolbar = frame.locator(".ui-list__toolbar");
  const layout = await box(toolbar.locator("[data-group='layout']"));
  const options = await box(toolbar.locator("[data-group='options']"));
  const beside = options.x - (layout.x + layout.width);
  const under = options.y - (layout.y + layout.height);
  expect(Math.max(beside, under)).toBeGreaterThanOrEqual(8);
});

test("library buttons do not take the demo's plain-button margin and border", async ({ page }) => {
  const frame = await open(page, "audit-log", 1280);
  const buttons = frame.locator('button[class^="ui-"], button[class*=" ui-"]').filter({ visible: true });
  await expect(buttons.first()).toBeVisible();
  const margins = await buttons.evaluateAll((found) => [...new Set(found.map((button) => getComputedStyle(button).marginBottom))]);
  expect(margins).toEqual(["0px"]);
});
