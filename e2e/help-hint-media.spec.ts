// UiHelpHint's media in a real browser: jsdom has no popover and plays nothing, so the lazy request, the muted playback,
// the Tab to the pause button and the still under reduced motion are checked here.
import { expect, test, type Page } from "@playwright/test";

import { openStyled } from "./styled";

/** The page, and the list of clip requests it has made. */
async function openHints(page: Page): Promise<string[]> {
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("hint-clip")) requests.push(request.url());
  });
  await openStyled(page, "/#/help-hint");
  return requests;
}

test("the clip loads on first open, plays muted, pauses by keyboard and closes on Escape", async ({ page }) => {
  const requests = await openHints(page);
  const trigger = page.getByRole("button", { name: "About Moving cards" });
  await expect(trigger).toBeVisible();
  expect(requests).toEqual([]);

  await trigger.focus();
  const video = page.locator("video.ui-help__clip");
  await expect(video).toBeVisible();
  await expect.poll(() => video.evaluate((element: HTMLVideoElement) => !element.paused && element.muted)).toBe(true);
  expect(requests.length).toBeGreaterThan(0);

  await page.keyboard.press("Tab");
  const pause = page.getByRole("button", { name: "Pause the clip" });
  await expect(pause).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Play the clip" })).toBeFocused();
  expect(await video.evaluate((element: HTMLVideoElement) => element.paused)).toBe(true);

  await page.keyboard.press("Escape");
  await expect(video).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("under reduced motion the still shows and the clip is never requested", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const requests = await openHints(page);
  await page.getByRole("button", { name: "About Moving cards" }).click();
  await expect(page.locator("img.ui-help__clip")).toBeVisible();
  await expect(page.locator(".ui-help__description")).toHaveText(/dragged from the left column/u);
  await expect(page.locator(".ui-help__description")).toBeVisible();
  await expect(page.locator("video.ui-help__clip")).toHaveCount(0);
  expect(requests).toEqual([]);
});
