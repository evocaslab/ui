import { expect, test, type Page } from "@playwright/test";

// A password manager fills and submits from its own JavaScript world (a content script), which shares the DOM with the
// page but none of its objects: the page cannot override `form.submit` for it. The scripts below run in such a world
// (Chromium's isolated world). All names and values are invented.

const USER = "ada@example.test";
const PHRASE = "made up words";

async function asExtension(page: Page, script: string): Promise<void> {
  const session = await page.context().newCDPSession(page);
  const { frameTree } = await session.send("Page.getFrameTree");
  const { executionContextId } = await session.send("Page.createIsolatedWorld", { frameId: frameTree.frame.id, worldName: "password-manager" });
  const { exceptionDetails } = await session.send("Runtime.evaluate", { expression: script, contextId: executionContextId });
  await session.detach();
  expect(exceptionDetails).toBeUndefined();
}

/** Put a value in the field, with the `input` event an extension usually sends, or without it. */
const fill = (name: string, value: string, event = true): string =>
  `{ const field = document.querySelector('input[name="${name}"]'); field.value = ${JSON.stringify(value)}; ${event ? "field.dispatchEvent(new Event('input', { bubbles: true }));" : ""} }`;
const form = (name: string): string => `document.querySelector('input[name="${name}"]').form`;
const credentials = (event = true): string => fill("username", USER, event) + fill("password", PHRASE, event);

/** Every address the page had, to prove that no field value ever got into one. */
async function open(page: Page): Promise<string[]> {
  const addresses: string[] = [];
  page.on("request", (request) => addresses.push(request.url()));
  page.on("framenavigated", (frame) => addresses.push(frame.url()));
  await page.goto("/#/sign-in-flow");
  await expect(page.locator('input[name="username"]')).toBeFocused();
  await page.evaluate(() => {
    (window as unknown as { samePage: boolean }).samePage = true;
  });
  return addresses;
}

async function expectNoLeak(page: Page, addresses: readonly string[]): Promise<void> {
  expect([...addresses, page.url()].filter((url) => /made(\+|%20| )up|ada(@|%40)|123456/u.test(url))).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { samePage?: boolean }).samePage)).toBe(true);
}

const codeField = (page: Page) => page.locator('input[name="otp"]');
const signedIn = (page: Page) => page.getByText("Signed in: demo.");

// After a cancelled `navigate` event Playwright keeps waiting for the navigation it saw requested, so its locators
// never answer again on that page: these checks read the DOM.
const reachesCodeStep = (page: Page) => expect.poll(() => page.evaluate(() => document.querySelector('input[name="otp"]') !== null)).toBe(true);
const reachesSignedIn = (page: Page) => expect.poll(() => page.evaluate(() => document.body.innerText.includes("Signed in: demo."))).toBe(true);

async function toCodeStep(page: Page): Promise<void> {
  await page.locator('input[name="username"]').fill(USER);
  await page.locator('input[name="password"]').fill(PHRASE);
  await page.keyboard.press("Enter");
  await expect(codeField(page)).toBeFocused();
}

test.describe("way 1: a native form.submit()", () => {
  test("signs in on the password step, and the page still takes the code by hand", async ({ page }) => {
    const addresses = await open(page);
    await asExtension(page, `${credentials()} ${form("password")}.submit();`);
    await reachesCodeStep(page);
    await page.keyboard.type("123456");
    await page.keyboard.press("Enter");
    await reachesSignedIn(page);
    await expectNoLeak(page, addresses);
  });

  test("signs in on the code step", async ({ page }) => {
    const addresses = await open(page);
    await toCodeStep(page);
    await asExtension(page, `${fill("otp", "123456")} ${form("otp")}.submit();`);
    await reachesSignedIn(page);
    await expectNoLeak(page, addresses);
  });

  test("signs in with no input event", async ({ page }) => {
    const addresses = await open(page);
    await asExtension(page, `${credentials(false)} ${form("password")}.submit();`);
    await reachesCodeStep(page);
    await expectNoLeak(page, addresses);
  });

  test("does nothing, and shows nothing in the address, without the Navigation API", async ({ page }) => {
    await page.addInitScript(() => {
      delete (window as { navigation?: unknown }).navigation;
    });
    const addresses = await open(page);
    await asExtension(page, `${credentials()} ${form("password")}.submit();`);
    await page.waitForLoadState("networkidle");
    await expect(page.locator('input[name="password"]')).toHaveValue(PHRASE);
    await expectNoLeak(page, addresses);
    await page.locator('input[name="password"]').press("Enter");
    await expect(codeField(page)).toBeVisible();
  });

  // The submission of an extension's world is a `navigate` event before the policy is applied to it.
  for (const policy of ["form-action 'self'", "form-action 'none'"]) {
    test(`signs in under a Content-Security-Policy with ${policy}`, async ({ page }) => {
      await page.route(
        (url) => url.pathname === "/",
        async (route) => {
          const response = await route.fetch();
          await route.fulfill({ response, headers: { ...response.headers(), "content-security-policy": policy } });
        },
      );
      const addresses = await open(page);
      await asExtension(page, `${credentials()} ${form("password")}.submit();`);
      await reachesCodeStep(page);
      await expectNoLeak(page, addresses);
    });
  }
});

// An automatic click: the form's submit button, and when that one cannot be pressed, the form's first button that can.
// This is a model of a picker, not 1Password's own rule.
const autoClick = (name: string): string =>
  `{ const own = ${form(name)}; (own.querySelector('button[type="submit"]:not(:disabled)') ?? own.querySelector('button:not(:disabled):not(.ui-field__toggle)')).click(); }`;

test.describe("way 2: an automatic click on the code step", () => {
  test("signs in instead of starting again", async ({ page }) => {
    const addresses = await open(page);
    await toCodeStep(page);
    await asExtension(page, fill("otp", "123456") + autoClick("otp"));
    await expect(signedIn(page)).toBeVisible();
    await expectNoLeak(page, addresses);
  });

  test("signs in with a click on the first button of the form", async ({ page }) => {
    const addresses = await open(page);
    await toCodeStep(page);
    await asExtension(page, `${fill("otp", "123456")} ${form("otp")}.querySelector('button').click();`);
    await expect(signedIn(page)).toBeVisible();
    await expectNoLeak(page, addresses);
  });

  test("loses nothing with a click on the first button of the password step, the reveal button", async ({ page }) => {
    const addresses = await open(page);
    await asExtension(page, `${credentials()} ${form("password")}.querySelector('button').click();`);
    await expect(page.locator('input[name="password"]')).toHaveValue(PHRASE);
    await expectNoLeak(page, addresses);
  });

  test("has no other button of the step inside the form", async ({ page }) => {
    await open(page);
    await toCodeStep(page);
    await expect(page.locator('form button[data-testid="sign-in-restart"]')).toHaveCount(0);
    await page.getByTestId("sign-in-restart").click();
    await expect(page.locator('input[name="username"]')).toHaveValue("");
  });
});

test.describe("way 3: fill and submit in the same tick", () => {
  const ways: [string, (name: string) => string, boolean][] = [
    ["a click on the submit button", (name) => `${form(name)}.querySelector('button[type="submit"]').click();`, true],
    ["requestSubmit()", (name) => `${form(name)}.requestSubmit();`, true],
    ["a click, with no input event", (name) => `${form(name)}.querySelector('button[type="submit"]').click();`, false],
    ["requestSubmit(), with no input event", (name) => `${form(name)}.requestSubmit();`, false],
  ];
  for (const [title, send, event] of ways) {
    test(`signs in on both steps: ${title}`, async ({ page }) => {
      const addresses = await open(page);
      await asExtension(page, credentials(event) + send("password"));
      await expect(codeField(page)).toBeVisible();
      await asExtension(page, fill("otp", "123456", event) + send("otp"));
      await expect(signedIn(page)).toBeVisible();
      await expectNoLeak(page, addresses);
    });
  }

  test("signs in when the code is filled the moment its field appears", async ({ page }) => {
    const addresses = await open(page);
    await asExtension(
      page,
      `new MutationObserver((_records, observer) => {
         if (!document.querySelector('input[name="otp"]')) return;
         observer.disconnect();
         ${fill("otp", "123456")} ${form("otp")}.requestSubmit();
       }).observe(document.body, { childList: true, subtree: true });
       ${credentials()} ${form("password")}.requestSubmit();`,
    );
    await expect(signedIn(page)).toBeVisible();
    await expectNoLeak(page, addresses);
  });
});

test.describe("by hand", () => {
  test("typing and pasting sign in, and Enter with a click stays on the code step", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    const addresses = await open(page);
    await page.keyboard.type(USER);
    await page.evaluate((text) => navigator.clipboard.writeText(text), PHRASE);
    await page.locator('input[name="password"]').focus();
    await page.keyboard.press("ControlOrMeta+v");
    await page.keyboard.press("Enter");
    // A second submit right behind the first. The button is `aria-disabled` by then, which Playwright waits out.
    await page.getByTestId("auth-submit").click({ force: true });
    await expect(codeField(page)).toBeVisible();
    await expect(page.getByTestId("auth-submit")).toHaveAttribute("aria-disabled", "true");
    await codeField(page).pressSequentially("123456");
    await page.keyboard.press("Enter");
    await expect(signedIn(page)).toBeVisible();
    await expectNoLeak(page, addresses);
  });
});
