// The screenshot baselines of pins-phone, shell-matrix and the filled-fields shots are drawn with the page's own
// `Roboto, sans-serif`. Chromium renders that as Liberation Sans on the CI image (`fonts-liberation`, needs.yaml) and
// as another font, for example DejaVu Sans, on a machine without it, which fails them as unreadable pixel diffs.
// `fc-match sans-serif` does not show the difference, so ask Chromium which font it really uses.
import { expect, type Page } from "@playwright/test";

const BASELINE_FONT = "Liberation Sans";

/** Fail with the cause, before any screenshot, when this machine draws `sans-serif` with another font. */
export async function expectBaselineFont(page: Page): Promise<void> {
  const probe = "baseline-font-probe";
  await page.evaluate((id) => {
    const element = document.createElement("span");
    element.id = id;
    element.style.fontFamily = "sans-serif";
    element.textContent = "probe";
    document.body.append(element);
  }, probe);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable");
  await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: `#${probe}` });
  const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
  await cdp.detach();
  await page.evaluate((id) => document.getElementById(id)?.remove(), probe);
  expect(
    fonts.map((font) => font.familyName),
    `these baselines need ${BASELINE_FONT} as sans-serif: install the fonts-liberation package (needs.yaml)`,
  ).toEqual([BASELINE_FONT]);
}
