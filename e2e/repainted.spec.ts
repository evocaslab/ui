// The page walk's `repainted` kind finds nothing on any demo page: no rule of the demo or of the library that names only
// an element changes the colours of a library control.
import { expect, test } from "@playwright/test";

import { walkLines, walkPages } from "../src/testing/pageWalk.js";

import { pages } from "../demo/registry";
import { guides } from "../demo/site";

for (const slug of ["", ...guides.map((entry) => entry.slug), ...pages.map((entry) => entry.slug)]) {
  test(`${slug || "home"} repaints no library control`, async ({ context }) => {
    const findings = await walkPages(context, {
      pages: [`/#/${slug}`],
      widths: [1280],
      languages: ["en"],
      rows: ["one"],
      setUp: () => Promise.resolve(),
      ready: async (page) => {
        await expect(page.locator(".v-main")).toBeVisible();
      },
    });
    expect(walkLines(findings.filter((finding) => finding.kind === "repainted"))).toEqual([]);
  });
}
