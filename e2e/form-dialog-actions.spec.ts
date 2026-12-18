// The action row of a full-screen form dialog on a phone: one row when the labels fit, so the fields keep the height.
// jsdom has no layout or media queries, so the boxes are measured here. It has no implicit form submission either, so
// plain Enter is pressed here too.
import { resolve } from "node:path";

import { expect, test } from "@playwright/test";

import { openStyled } from "./styled";

test("375 px: the form dialog's actions are one compact row", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await openStyled(page, "/#/form-dialogs");
  await page.getByRole("button", { name: "Edit (form dialog)" }).click();
  const row = page.getByTestId("form-dialog").locator(".v-card-actions");
  await expect(row).toBeVisible();
  // The dialog scales in: measure once the transition is over.
  await expect.poll(async () => (await row.getByTestId("form-submit").boundingBox())?.height).toBeGreaterThanOrEqual(44);

  const cancel = await row.getByTestId("form-cancel").boundingBox();
  const submit = await row.getByTestId("form-submit").boundingBox();
  expect(cancel?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(submit?.height ?? 0).toBeGreaterThanOrEqual(44);
  expect(submit?.y).toBe(cancel?.y);
  expect((submit?.x ?? 0) + (submit?.width ?? 0)).toBeLessThanOrEqual(375);
  expect((await row.boundingBox())?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(70);

  // The same pinned text font as the visual baselines (see visual.css).
  await expect(row).toHaveScreenshot("form-dialog-actions-phone.png", {
    maxDiffPixelRatio: 0.01,
    stylePath: resolve(process.cwd(), "e2e/visual.css"),
  });
});

test("plain Enter in a single-line field submits the form dialog", async ({ page }) => {
  await openStyled(page, "/#/form-dialogs");
  await page.getByRole("button", { name: "Edit (form dialog)" }).click();
  const dialog = page.getByTestId("form-dialog");
  await expect(dialog.getByTestId("form-submit")).toBeVisible();
  await dialog.getByRole("textbox", { name: "Email" }).press("Enter");
  // The demo's save closes the dialog; nothing else in this test can.
  await expect(dialog).toBeHidden();
});
