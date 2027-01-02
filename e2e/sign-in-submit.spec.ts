// Sign-in with password-manager style fill and submit (B-270102-sign-in-works-with-password-manager-submit):
// 1. A native `form.submit()` (which skips the submit event) never puts field values in the address.
// 2. On the second step, "Start again" sits outside the form so an automatic submit cannot pick it.
// 3. Filling and submitting in the same tick, or filling without an `input` event, still signs in on both steps.
// 4. Typing and pasting by hand still work.
import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("native form.submit() never puts field values in the address", async ({ page }) => {
  await openStyled(page, "/#/sign-in-flow");
  const seen: { method: string; url: string }[] = [];
  page.on("request", (request) => {
    if (request.isNavigationRequest()) seen.push({ method: request.method(), url: request.url() });
  });
  await page.route("**/*", async (route) => {
    if (route.request().isNavigationRequest() && route.request().method() === "POST") {
      await route.abort();
      return;
    }
    await route.continue();
  });

  await page.locator('input[name="username"]').fill("ada@example.test");
  await page.locator('input[name="password"]').fill("super-secret-pw");

  const method = await page.locator("form").first().getAttribute("method");
  expect(method?.toLowerCase()).toBe("post");

  await page.evaluate(() => {
    const form = document.querySelector<HTMLFormElement>("form");
    form?.submit();
  });

  await expect.poll(() => seen.length).toBeGreaterThanOrEqual(1);
  expect(page.url()).not.toContain("super-secret-pw");
  expect(page.url()).not.toContain("ada@example.test");
  for (const req of seen) {
    expect(req.url).not.toContain("super-secret-pw");
    expect(req.url).not.toContain("ada@example.test");
  }
});

test("second step keeps Start again outside the form and auth-submit first inside it", async ({ page }) => {
  await openStyled(page, "/#/sign-in-flow");
  await page.locator('input[name="username"]').fill("ada@example.test");
  await page.locator('input[name="password"]').fill("correct horse");
  await page.getByTestId("auth-submit").click();
  await expect(page.getByRole("heading", { level: 1, name: "Second step" })).toBeVisible();

  const layout = await page.evaluate(() => {
    const form = document.querySelector("form");
    const submit = document.querySelector<HTMLButtonElement>('[data-testid="auth-submit"]');
    const restart = document.querySelector<HTMLButtonElement>('[data-testid="sign-in-restart"]');
    if (!form || !submit || !restart) return null;
    const enabledInForm = Array.from(form.querySelectorAll<HTMLButtonElement>("button")).filter((button) => !button.disabled);
    return {
      restartInForm: form.contains(restart),
      firstEnabledTestId: enabledInForm[0]?.getAttribute("data-testid") ?? null,
      restartAfterSubmit: Boolean(submit.compareDocumentPosition(restart) & Node.DOCUMENT_POSITION_FOLLOWING),
      restartType: restart.getAttribute("type"),
    };
  });

  expect(layout).toEqual({
    restartInForm: false,
    firstEnabledTestId: "auth-submit",
    restartAfterSubmit: true,
    restartType: "button",
  });
});

test("fill and submit in the same tick signs in on both steps", async ({ page }) => {
  await openStyled(page, "/#/sign-in-flow");
  await page.evaluate(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    const user = document.querySelector<HTMLInputElement>('input[name="username"]');
    const pw = document.querySelector<HTMLInputElement>('input[name="password"]');
    const submit = document.querySelector<HTMLButtonElement>('[data-testid="auth-submit"]');
    if (!set || !user || !pw || !submit) throw new Error("missing password step controls");
    set.call(user, "ada@example.test");
    user.dispatchEvent(new Event("input", { bubbles: true }));
    set.call(pw, "correct horse");
    pw.dispatchEvent(new Event("input", { bubbles: true }));
    submit.click();
  });

  await expect(page.getByRole("heading", { level: 1, name: "Second step" })).toBeVisible();

  await page.evaluate(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    const otp = document.querySelector<HTMLInputElement>('input[name="otp"]');
    const submit = document.querySelector<HTMLButtonElement>('[data-testid="auth-submit"]');
    if (!set || !otp || !submit) throw new Error("missing second step controls");
    set.call(otp, "123456");
    otp.dispatchEvent(new Event("input", { bubbles: true }));
    submit.click();
  });

  await expect(page.getByText("Signed in: demo.")).toBeVisible();
});

test("fill without input events and submit signs in on both steps", async ({ page }) => {
  await openStyled(page, "/#/sign-in-flow");
  await page.evaluate(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    const user = document.querySelector<HTMLInputElement>('input[name="username"]');
    const pw = document.querySelector<HTMLInputElement>('input[name="password"]');
    const form = document.querySelector<HTMLFormElement>("form");
    if (!set || !user || !pw || !form) throw new Error("missing password step controls");
    set.call(user, "ada@example.test");
    set.call(pw, "correct horse");
    form.requestSubmit();
  });

  await expect(page.getByRole("heading", { level: 1, name: "Second step" })).toBeVisible();

  await page.evaluate(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    const otp = document.querySelector<HTMLInputElement>('input[name="otp"]');
    const form = document.querySelector<HTMLFormElement>("form");
    if (!set || !otp || !form) throw new Error("missing second step controls");
    set.call(otp, "123456");
    form.requestSubmit();
  });

  await expect(page.getByText("Signed in: demo.")).toBeVisible();
});

test("typing by hand and pressing Enter still signs in", async ({ page }) => {
  await openStyled(page, "/#/sign-in-flow");
  await page.locator('input[name="username"]').pressSequentially("ada@example.test");
  await page.locator('input[name="password"]').pressSequentially("correct horse");
  await page.locator('input[name="password"]').press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Second step" })).toBeVisible();

  await page.locator('input[name="otp"]').pressSequentially("123456");
  await page.locator('input[name="otp"]').press("Enter");
  await expect(page.getByText("Signed in: demo.")).toBeVisible();
});
