// The list reads its own box in a real browser (layouts slice 3): cards in a 500 px box on a wide window, and the map
// beside a long table stays in view while the page scrolls. The box sizes are set here, not taken from the demo page.
import { expect, test } from "@playwright/test";

import { example, open } from "./a11yKeysPage";

test.use({ viewport: { width: 1920, height: 900 } });

test("a 500 px box on a wide window shows the table as hairline rows", async ({ page }) => {
  await open(page, "list-views");
  const list = example(page, "ListViewsExample").getByRole("group", { name: "Tasks", exact: true });
  await expect(list.locator("table")).toBeVisible();
  await list.evaluate((node) => {
    node.style.width = "500px";
  });
  await expect(list.locator(".ui-list__rows")).toBeVisible();
  await expect(list.locator("table")).toHaveCount(0);
});

test("the map beside the table stays in view while the page scrolls", async ({ page }) => {
  await open(page, "list-views");
  const main = example(page, "ListViewsExample");
  await main.getByRole("button", { name: "Table and map", exact: true }).click();
  const list = main.getByRole("group", { name: "Tasks", exact: true });
  await list.evaluate((node) => {
    node.style.width = "1000px";
  });
  const side = list.locator('.ui-split > [data-pane="side"]');
  await expect(side).toBeVisible();
  // Rows far longer than the window: the side sticks to the window's top while they pass.
  await list.locator(".ui-list__pane").evaluate((node) => {
    node.style.minHeight = "3000px";
  });
  await list.evaluate((node) => {
    window.scrollTo(0, node.getBoundingClientRect().top + window.scrollY + 1000);
  });
  await expect.poll(async () => Math.round((await side.boundingBox())?.y ?? -1000)).toBe(0);
});
