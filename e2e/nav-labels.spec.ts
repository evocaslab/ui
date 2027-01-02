// Long menu labels: at most two lines inside the row's highlight, then "…" with the full text in a tooltip. jsdom has no
// layout, so the boxes are measured here.
import { expect, test, type Locator, type Page } from "@playwright/test";

import { openStyled } from "./styled";

const TWO_LINES = "Quarterly stock and delivery reports";
const TOO_LONG = "Quarterly stock, delivery and returns reports for every warehouse in the region";

interface Measured {
  lines: number;
  cut: boolean;
  inside: boolean;
  row: number;
}

/** Puts `text` in the row's label and measures it: the lines shown, whether text is cut, and whether it stays in the row. */
function measure(row: Locator, text: string): Promise<Measured> {
  return row.evaluate((element, value) => {
    const label = element.querySelector(".ui-nav__label");
    if (label === null) throw new Error("no label");
    label.textContent = value;
    const box = element.getBoundingClientRect();
    const inner = label.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(label);
    // The lines drawn inside the label's box; clamped ones fall outside it.
    const tops = [...range.getClientRects()].filter((rect) => rect.bottom <= inner.bottom + 1).map((rect) => Math.round(rect.top));
    return {
      lines: new Set(tops).size,
      cut: label.scrollHeight > label.clientHeight + 1 || label.scrollWidth > label.clientWidth + 1,
      inside: inner.left >= box.left - 0.5 && inner.right <= box.right + 0.5 && inner.top >= box.top - 0.5 && inner.bottom <= box.bottom + 0.5 && label.scrollWidth <= label.clientWidth + 1 && getComputedStyle(label).overflowY !== "visible",
      row: box.height,
    };
  }, text);
}

/** The demo page gives the menu its whole width; an app's rail is about this wide. */
async function openMenu(page: Page): Promise<void> {
  await openStyled(page, "/#/nav");
  await page.locator(".ui-nav").evaluate((nav) => {
    nav.style.width = "16rem";
  });
}

const ROWS = [
  { name: "entry", selector: ".ui-nav__link" },
  { name: "group title", selector: ".ui-collapsible__trigger" },
];

for (const { name, selector } of ROWS) {
  test(`a long ${name} label wraps to two lines, a longer one is cut with a tooltip`, async ({ page }) => {
    await openMenu(page);
    const row = page.locator(`.ui-nav ${selector}`).first();
    const tip = page.locator(".ui-nav__tip");

    const short = await measure(row, "Home");
    expect(short).toMatchObject({ lines: 1, cut: false, inside: true });
    expect(short.row).toBeGreaterThanOrEqual(name === "entry" ? 44 : 36);

    expect(await measure(row, TWO_LINES)).toMatchObject({ lines: 2, cut: false, inside: true });
    await row.hover();
    await expect(tip).toBeHidden();

    await page.mouse.move(900, 10);
    expect(await measure(row, TOO_LONG)).toMatchObject({ lines: 2, cut: true, inside: true });
    await expect(row.locator(".ui-nav__label")).toHaveCSS("-webkit-line-clamp", "2");
    await row.hover();
    await expect(tip).toBeVisible();
    await expect(tip).toContainText(TOO_LONG);
    // The pointer can move onto the bubble; Escape closes it.
    await tip.hover();
    await expect(tip).toBeVisible();
    await page.mouse.move(900, 10);
    await expect(tip).toBeHidden();
    await row.focus();
    await expect(tip).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
  });
}

test("a cut label in the phone drawer shows its tooltip inside the window", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await openStyled(page, "/#/nav");
  await page.getByRole("button", { name: "Open menu (phone width)" }).click();
  const row = page.locator(".ui-nav .ui-nav__link").first();
  await expect(row).toBeVisible();
  await measure(row, TOO_LONG);
  await row.focus();
  const box = await page.locator(".ui-nav__tip").boundingBox();
  if (box === null) throw new Error("no tooltip box");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(360);
});

// TEMPORARY: takes a picture from CI (no baseline); removed in the next commit.
test("probe picture of wrapped labels", async ({ page }) => {
  await openMenu(page);
  await measure(page.locator(".ui-nav .ui-nav__link").nth(0), TWO_LINES);
  await measure(page.locator(".ui-nav .ui-collapsible__trigger").nth(0), TOO_LONG);
  const row = page.locator(".ui-nav .ui-nav__link").nth(1);
  await measure(row, TOO_LONG);
  await row.focus();
  await expect(page.locator(".ui-nav__tip")).toBeVisible();
  await expect(page).toHaveScreenshot("probe-nav.png");
});
