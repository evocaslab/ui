// Opening a demo page in a settled, styled state, shared by the specs that measure or shoot pages.
import { expect, type Locator, type Page } from "@playwright/test";

/** The app root: Vuetify's `.v-application` (a locator, never a `document.body` fallback). */
export const root = (page: Page): Locator => page.locator("#app > .v-application");

/** Every stylesheet request of the page with its outcome (status or failure text), for the failure message. */
function logStylesheets(page: Page): string[] {
  const log: string[] = [];
  page.on("response", (response) => {
    if (response.request().resourceType() === "stylesheet") log.push(`${String(response.status())} ${response.url()}`);
  });
  page.on("requestfailed", (request) => {
    if (request.resourceType() === "stylesheet") log.push(`failed (${request.failure()?.errorText ?? "?"}) ${request.url()}`);
  });
  return log;
}

/** Open a demo page with Vuetify's stylesheet applied. Under heavy load the root once stayed unstyled (`display:
 * block`) for 30 s with its classes in place: the stylesheet was slow or lost (B-261126-phone-width-unstyled-root-flaky).
 * Wait 10 s, then reload once; a second miss fails with the stylesheet requests in the message. */
export async function openStyled(page: Page, url: string): Promise<void> {
  const stylesheets = logStylesheets(page);
  await page.goto(url);
  await expect(page.locator(".v-main")).toBeVisible();
  const styled = await expect(root(page))
    .toHaveCSS("display", "flex", { timeout: 10_000 })
    .then(() => true)
    .catch(() => false);
  if (styled) return;
  stylesheets.push("-- reload --");
  await page.reload();
  await expect(page.locator(".v-main")).toBeVisible();
  await expect(root(page), `app root unstyled; stylesheet requests: ${stylesheets.join("; ") || "none"}`).toHaveCSS(
    "display",
    "flex",
  );
}

/** Waits for the shell's width transitions to end, so a box is measured where it settles, not on the way. */
export async function shellSettled(page: Page): Promise<void> {
  await page.locator(".ui-shell").first().evaluate(async (shell) => {
    const running = shell.getAnimations({ subtree: true }).filter((animation) => animation instanceof CSSTransition);
    await Promise.allSettled(running.map((animation) => animation.finished));
  });
}

/** The demo's dark `background`: the paper of the library's own brand kit (brand/generated/tokens.css, #111219). */
const DARK_BACKGROUND = "rgb(17, 18, 25)";

/** Turn on the demo's dark theme and wait until it is painted: the root has the dark class and the dark background
 * (a class alone can be in place before the theme's stylesheet is; B-261126-visual-dark-user-menu-flaky). */
/** Picks "Dark" in the site header's theme menu (the library's UiThemeSwitch), at any width. */
export async function pickDarkTheme(page: Page): Promise<void> {
  const header = page.locator("header");
  await header.getByRole("button", { name: /^Theme:/u }).click();
  await page.getByRole("menuitemradio", { name: /^Dark/u }).click();
}

export async function switchToDark(page: Page): Promise<void> {
  await pickDarkTheme(page);
  await expect(root(page)).toHaveClass(/\bv-theme--dark\b/);
  await expect(root(page)).toHaveCSS("background-color", DARK_BACKGROUND);
}
