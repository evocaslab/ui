// Every demo page with the worst-case data (`?data=worst`, demo/data/, docs/worst-case-data.md) at the smallest phone
// (320 px) and at 200 % text size (the root font-size at 200 %, WCAG 1.4.4): the page must not scroll sideways, no
// control may sit outside the viewport, no text may be clipped by its own box, and no shown image may be broken.
// jsdom has no layout, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

import { pages } from "../demo/registry";
import { openStyled } from "./styled";

/** Elements whose text may run past their box, each with the reason. Matched with `Element.matches`. */
const ALLOWED_CLIPS: readonly { selector: string; reason: string }[] = [
  { selector: "input, textarea, select", reason: "a field scrolls its own value" },
];

/** Pages left out, each with the backlog item that tracks the break. */
const KNOWN_BREAKS: Readonly<Record<string, string>> = {};

interface Finding {
  kind: "page overflow" | "control outside" | "clipped text" | "broken image";
  what: string;
}

/** Everything wrong on the settled page, as readable lines. */
async function findings(page: Page, allowed: readonly string[]): Promise<Finding[]> {
  return page.evaluate((allowedSelectors) => {
    const out: { kind: "page overflow" | "control outside" | "clipped text" | "broken image"; what: string }[] = [];
    const name = (el: Element): string => {
      const text = (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
      const classes = [...el.classList].slice(0, 3).join(".");
      return `${el.tagName.toLowerCase()}${classes === "" ? "" : `.${classes}`} "${text}"`;
    };
    const shown = (el: Element): boolean => {
      if (!(el instanceof HTMLElement) || el.closest("[inert], [hidden], [aria-hidden=true]") !== null) return false;
      // A closed <details> keeps its body laid out but not painted: only its summary shows.
      const closed = el.closest("details:not([open])");
      if (closed !== null && closed.querySelector(":scope > summary")?.contains(el) !== true) return false;
      const style = getComputedStyle(el);
      return el.getClientRects().length > 0 && style.visibility === "visible" && Number(style.opacity) > 0;
    };
    /** Where a control is cut off: "" when it shows whole or sits in a box that scrolls sideways (reachable there),
     * else the clipping box (an `overflow: hidden` card) or the viewport. */
    const cutBy = (el: Element): string => {
      const box = el.getBoundingClientRect();
      for (let node = el.parentElement; node !== null && node !== document.body; node = node.parentElement) {
        const overflow = getComputedStyle(node).overflowX;
        if (overflow === "auto" || overflow === "scroll") return "";
        if (overflow === "hidden" || overflow === "clip") {
          const frame = node.getBoundingClientRect();
          if (box.left < frame.left - 1 || box.right > frame.right + 1) return `clipped by ${name(node).split(" ")[0] ?? ""}`;
        }
      }
      return box.left < -1 || box.right > window.innerWidth + 1 ? "outside the viewport" : "";
    };
    const root = document.documentElement;
    if (root.scrollWidth > window.innerWidth) out.push({ kind: "page overflow", what: `${String(root.scrollWidth)} > ${String(window.innerWidth)}` });

    const controls = document.querySelectorAll("button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=tab], [role=checkbox]");
    for (const el of controls) {
      if (!shown(el)) continue;
      const box = el.getBoundingClientRect();
      if (box.width <= 1 || box.height <= 1) continue;
      const cut = cutBy(el);
      if (cut !== "") out.push({ kind: "control outside", what: `${name(el)} ${String(Math.round(box.left))}..${String(Math.round(box.right))} ${cut}` });
    }

    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      // A box 1 px wide or high is visually hidden text for screen readers (`.ui-sr`, a phone's icon-only label).
      if (el.clientWidth <= 1 || el.clientHeight <= 1 || el.scrollWidth <= el.clientWidth + 1 || !shown(el)) continue;
      if (![...el.childNodes].some((child) => child.nodeType === Node.TEXT_NODE && (child.textContent ?? "").trim() !== "")) continue;
      const style = getComputedStyle(el);
      // Meant to scroll (a snippet, a table region) or to ellipsize (the full text is in a title or a tooltip).
      if (style.overflowX === "auto" || style.overflowX === "scroll" || style.textOverflow === "ellipsis") continue;
      if (allowedSelectors.some((selector) => el.matches(selector))) continue;
      out.push({ kind: "clipped text", what: `${name(el)} ${String(el.scrollWidth)} > ${String(el.clientWidth)}` });
    }

    for (const img of document.querySelectorAll("img")) {
      if (shown(img) && img.complete && img.naturalWidth === 0) out.push({ kind: "broken image", what: img.getAttribute("src") ?? "" });
    }
    return out;
  }, allowed);
}

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}

const modes = [
  { name: "320 px", viewport: { width: 320, height: 800 }, rootFont: "" },
  { name: "200 % text", viewport: { width: 1280, height: 800 }, rootFont: "200%" },
] as const;

const allowed = ALLOWED_CLIPS.map((entry) => entry.selector);

for (const mode of modes) {
  test.describe(`worst-case data, ${mode.name}`, () => {
    test.use({ viewport: mode.viewport });

    for (const entry of pages) {
      if (KNOWN_BREAKS[entry.slug] !== undefined) continue;
      test(`${entry.slug} fits`, async ({ page }) => {
        await openStyled(page, `/?data=worst#/${entry.slug}`);
        if (mode.rootFont !== "") await page.evaluate((size) => (document.documentElement.style.fontSize = size), mode.rootFont);
        await settle(page);
        // A real break never settles; a transition that is still running does.
        await expect.poll(() => findings(page, allowed), { timeout: 5_000 }).toEqual([]).catch(() => undefined);
        expect(await findings(page, allowed), `${entry.slug} at ${mode.name}`).toEqual([]);
      });
    }
  });
}

// The switch is in the URL and survives moving to another page and a reload.
test("the data switch keeps across pages and a reload", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStyled(page, "/?data=worst#/list-helpers");
  await expect(page.getByText("Hubert Blaine Wolfeschlegelsteinhausenbergerdorff").first()).toBeVisible();
  await page.goto("/?data=worst#/list-engine");
  await page.reload();
  await expect(page.getByText("Llanfairpwllgwyngyllgogerychwyrndrobwllllantysiliogogogoch").first()).toBeVisible();
  await openStyled(page, "/#/list-engine");
  await expect(page.locator(".ui-list").getByText("Kraków").first()).toBeVisible();
  await openStyled(page, "/?data=empty#/list-engine");
  await expect(page.locator(".ui-list").last()).toBeVisible();
  await expect(page.locator(".ui-list").getByText("Kraków")).toHaveCount(0);
});

// A closed menu is skipped by the sweep above, so the row actions menu is opened here: at 200 % text its panel once
// stayed as narrow as the column and cut "Assign to me", "Close" and "Delete" past their buttons.
test("the row actions menu fits its labels at 200 % text", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await openStyled(page, "/?data=worst#/list-table");
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  await settle(page);
  await page.locator("details.ui-rowactions > summary").first().click();
  const panel = page.locator("details.ui-rowactions[open] > div");
  await expect(panel.locator("button").first()).toBeVisible();
  const clipped = await panel.evaluate((root) =>
    [...root.querySelectorAll<HTMLElement>("button, a")].filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent?.trim() ?? ""),
  );
  expect(clipped).toEqual([]);
});

// The checks must be able to fail: a wide block, a clipped label and a broken image are each caught.
test("catches overflow, clipped text and a broken image", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await openStyled(page, "/");
  await page.evaluate(() => {
    const main = document.querySelector(".v-main");
    const wide = document.createElement("div");
    wide.style.cssText = "width:2000px;height:10px";
    const clipped = document.createElement("p");
    clipped.style.cssText = "width:50px;overflow:hidden;white-space:nowrap";
    clipped.textContent = "Найвідповідальніший співробітник";
    const img = document.createElement("img");
    img.src = "./missing-avatar.png";
    img.alt = "";
    img.width = 20;
    img.height = 20;
    const frame = document.createElement("div");
    frame.style.cssText = "width:100px;overflow:hidden";
    const button = document.createElement("button");
    button.style.cssText = "margin-left:150px;width:60px;height:44px";
    button.textContent = "Save";
    frame.append(button);
    main?.append(wide, clipped, img, frame);
  });
  await settle(page);
  const kinds = new Set((await findings(page, allowed)).map((finding) => finding.kind));
  expect([...kinds].sort()).toEqual(["broken image", "clipped text", "control outside", "page overflow"]);
});
