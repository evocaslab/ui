// UiListToolbar in a real browser (B-261126-list-toolbar-find-align): in the find group, plain buttons and the
// <details> menu summaries share one top and bottom edge, at phone and desktop width, light and dark. jsdom has no
// layout, so the boxes are measured here.
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

async function open(page: Page, theme: "light" | "dark"): Promise<void> {
  await openStyled(page, "/#/list-toolbar-parts");
  await expect(page.locator(".ui-toolbar__find").first()).toBeVisible();
  if (theme === "dark") {
    await page.getByLabel("Dark theme").check({ force: true });
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.evaluate(async () => document.fonts.ready.then(() => undefined));
}

type Edge = { name: string; top: number; bottom: number };

/** Top and bottom edge of every visible button and menu summary in the first find group. */
async function edges(page: Page): Promise<Edge[]> {
  return page.locator(".ui-toolbar__find").first().evaluate((group) => {
    const controls = group.querySelectorAll<HTMLElement>(":scope button.ui-list__btn, :scope details > summary.ui-list__btn");
    return [...controls]
      // A menu's content is not part of the row, open or closed (closed <details> content keeps an offsetParent).
      .filter((el) => el.offsetParent !== null && el.closest("details > :not(summary)") === null)
      .map((el) => {
        const box = el.getBoundingClientRect();
        return { name: (el.textContent ?? "").trim(), top: Math.round(box.top), bottom: Math.round(box.bottom) };
      });
  });
}

/** Pairs on the same wrapped line (tops within half a control height) whose top or bottom differ. */
function misaligned(all: Edge[]): string[] {
  const show = (e: Edge): string => `${e.name} ${String(e.top)}-${String(e.bottom)}`;
  return all.flatMap((a) =>
    all.filter((b) => Math.abs(a.top - b.top) < 20 && (b.top !== a.top || b.bottom !== a.bottom)).map((b) => `${show(a)} vs ${show(b)}`),
  );
}

for (const theme of ["light", "dark"] as const) {
  for (const width of [360, 1280]) {
    test(`find group: buttons and menus share one top and bottom edge at ${String(width)} px, ${theme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme: theme });
      await open(page, theme);
      expect((await edges(page)).some((e) => e.name !== "")).toBe(true);
      // Controls on the same wrapped line (their tops within half a control height) must match exactly. Polled: on a
      // loaded machine one read came before the layout settled ("More" 299 against 318,
      // B-261129-e2e-flaky-under-load); a real misalignment still fails when the poll times out.
      await expect.poll(async () => misaligned(await edges(page))).toEqual([]);
    });
  }
}
