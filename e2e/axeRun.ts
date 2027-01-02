// Axe in a real browser, shared by the specs that open whole pages (HQ practices/accessibility.md).
import { createRequire } from "node:module";

import type { Page } from "@playwright/test";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Rules switched off for the demo pages, each with the reason (an empty record means none). */
const EXCEPTIONS: Record<string, string> = {};

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

/** Run axe in the page (the library the unit tests use, so both tiers judge by the same rules). */
export async function violations(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async (disabled) => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]));
    return (await axe.run(document, { rules })).violations;
  }, Object.keys(EXCEPTIONS));
  return found.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} <${node.html.slice(0, 90)}>`).join(" | ")}`,
  );
}

/** How many axe readings a page gets before its report counts (a real violation is in every one of them). */
const READINGS = 3;

/**
 * Axe on a settled page. A colour still fading after the theme switch reads as low contrast, so first wait for the
 * running CSS transitions to end, then read again while a reading still finds something. The bound is
 * a number of readings, not wall time: under a loaded machine one axe run alone can take longer than a 5 s poll window
 * (B-261127-axe-dark-poll-timeout-under-load), and the test's own timeout still caps the whole.
 */
export async function settledViolations(page: Page): Promise<string[]> {
  let found: string[] = [];
  for (let reading = 0; reading < READINGS; reading += 1) {
    // Only transitions: an infinite animation (a spinner) never finishes.
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    found = await violations(page);
    if (found.length === 0) {
      break;
    }
  }
  return found;
}
