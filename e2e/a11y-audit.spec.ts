// A11y audit of every demo page (B-261129-a11y-audit-all-components): axe with every rule (contrast included) in light
// and dark and in each state the live examples can reach (open dialog or menu, error, busy: every example button is
// pressed in turn), then a keyboard walk (Tab reaches the controls, focus is visible, Escape closes an overlay and
// returns focus) and the keys the registry's `keyboard` notes name. Results are summarised in docs/a11y-audit.md.
import { createRequire } from "node:module";

import { expect, test, type Locator, type Page } from "@playwright/test";

import { pickDarkTheme } from "./styled";

import { pages } from "../demo/registry";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Rules switched off, each with the reason (an empty record means none). */
const EXCEPTIONS: Record<string, string> = {};

/**
 * Findings that come from the demo page, not from a component, each with the reason. `region` on a tooltip: Vuetify
 * renders a tooltip in its own overlay container outside every landmark (a page-level rule; tooltips are not content).
 * `landmark-unique` on page-templates: that page shows several settings examples, each with the same "On this page"
 * navigation, which an app with one settings page does not have.
 */
const demoOnly = (slug: string, line: string): boolean =>
  (line.startsWith("region:") && line.includes("v-tooltip")) ||
  (slug === "page-templates" && line.startsWith("landmark-unique:"));

/** Most example buttons pressed on one page (keeps the run short; the biggest page has fewer than this). */
const MAX_TRIGGERS = 14;
/** A page that renders 1000 rows makes every axe run slow (the CI runner took over 60 s for 14 states): fewer states. */
const HEAVY_PAGE_TRIGGERS: Readonly<Record<string, number>> = { "list-table": 4 };

/** The live examples of the page: nothing from the drawer, the code blocks or the pager. */
const examples = (page: Page): Locator => page.locator(".v-main section[aria-label^='Example '] .v-card");

interface Violation {
  id: string;
  nodes: { target: string[]; html: string }[];
}

async function violations(page: Page): Promise<string[]> {
  if (!(await page.evaluate(() => "axe" in window))) await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async (disabled) => {
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    const rules = Object.fromEntries(disabled.map((id) => [id, { enabled: false }]));
    return (await axe.run(document, { rules })).violations;
  }, Object.keys(EXCEPTIONS));
  return found.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} <${node.html.slice(0, 90)}>`).join(" | ")}`,
  );
}

/** Axe after running CSS transitions have ended (a fading colour reads as low contrast); a second reading confirms a hit. */
async function settled(page: Page, slug: string): Promise<string[]> {
  let found: string[] = [];
  for (let reading = 0; reading < 3; reading += 1) {
    await page.evaluate(() =>
      Promise.all(
        document
          .getAnimations()
          .filter((animation) => animation instanceof CSSTransition)
          .map((animation) => animation.finished.catch(() => undefined)),
      ),
    );
    found = (await violations(page)).filter((line) => !demoOnly(slug, line));
    if (found.length === 0) break;
  }
  return found;
}

const OVERLAY = ".v-overlay--active, dialog[open], [role='dialog'], [role='menu'], [role='alertdialog']";

/** The visible example buttons (not links: they navigate), as stable indexes into the live examples. */
async function triggerCount(page: Page): Promise<number> {
  return Math.min(await examples(page).locator("button:visible, [role='button']:visible").count(), MAX_TRIGGERS);
}

async function openPage(page: Page, slug: string, theme: "light" | "dark"): Promise<void> {
  await page.goto(`/#/${slug}`);
  await expect(page.locator(".v-main")).toBeVisible();
  if (theme === "dark") {
    await pickDarkTheme(page);
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.waitForLoadState("networkidle");
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`axe in every state, ${theme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: theme });

    for (const entry of pages) {
      test(`${entry.slug}`, async ({ page }) => {
        await openPage(page, entry.slug, theme);
        const problems: string[] = [];
        const first = await settled(page, entry.slug);
        if (first.length > 0) problems.push(`initial: ${first.join(" ;; ")}`);

        const count = Math.min(await triggerCount(page), HEAVY_PAGE_TRIGGERS[entry.slug] ?? MAX_TRIGGERS);
        for (let index = 0; index < count; index += 1) {
          const trigger = examples(page).locator("button:visible, [role='button']:visible").nth(index);
          if (!(await trigger.isVisible()) || !(await trigger.isEnabled())) continue;
          const name = ((await trigger.innerText().catch(() => "")) || (await trigger.getAttribute("aria-label")) || `#${String(index)}`).trim().slice(0, 40);
          const before = page.url();
          await trigger.click({ timeout: 5000, trial: false }).catch(() => undefined);
          if (page.url() !== before) {
            await page.goBack();
            continue;
          }
          await page.waitForTimeout(150); // an overlay's enter transition
          const found = await settled(page, entry.slug);
          if (found.length > 0) problems.push(`after "${name}": ${found.join(" ;; ")}`);
          // Leave the overlay so the next trigger is reachable.
          for (let attempt = 0; attempt < 3 && (await page.locator(OVERLAY).filter({ visible: true }).count()) > 0; attempt += 1) {
            await page.keyboard.press("Escape");
            await page.waitForTimeout(150);
          }
        }
        expect(problems).toEqual([]);
      });
    }
  });
}

/** True when the focused element, or the box that wraps it (a field's border box), shows a focus indicator. */
async function focusVisible(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    let element: Element | null = document.activeElement;
    if (element === null || element === document.body) return false;
    for (let depth = 0; depth < 5 && element !== null; depth += 1) {
      const style = getComputedStyle(element);
      const outline = style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0;
      const ring = style.boxShadow !== "none";
      const overlay = element.classList.contains("v-btn") && parseFloat(getComputedStyle(element, "::after").opacity) > 0;
      if (outline || ring || overlay) return true;
      element = element.parentElement;
    }
    return false;
  });
}

test.describe("keyboard walk", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const entry of pages) {
    test(`${entry.slug}`, async ({ page }) => {
      await page.goto(`/#/${entry.slug}`);
      await expect(page.locator(".v-main")).toBeVisible();
      await page.waitForLoadState("networkidle");

      // Every enabled, visible control of the live examples is reached by Tab, and shows focus when it is.
      // Radios and the items of a roving group (tabs, listbox, grid, menu, toolbar) are reached by arrow keys, one Tab stop.
      const wanted: string[] = await examples(page).locator("button, a[href], input:not([type=radio]), select, textarea").evaluateAll((nodes) =>
        nodes
          .filter((node) => {
            const element = node as HTMLElement;
            const box = element.getBoundingClientRect();
            return (
              box.width > 0 &&
              box.height > 0 &&
              !element.hasAttribute("disabled") &&
              !element.closest("details:not([open]) > :not(summary), [inert], [aria-hidden='true'],[role=tablist], [role=listbox], [role=grid], [role=menu], [role=toolbar], [role=radiogroup], [role=tree]") &&
              element.tabIndex >= 0 &&
              getComputedStyle(element).visibility !== "hidden"
            );
          })
          .map((node, order) => {
            (node as HTMLElement).dataset["auditId"] = String(order);
            return `${String(order)}: ${(node as HTMLElement).outerHTML.slice(0, 110)}`;
          }),
      );
      await page.locator(".v-main h1").first().evaluate((heading) => {
        heading.setAttribute("tabindex", "-1");
        heading.focus();
      });
      const reached = new Set<number>();
      const unfocusedLook: string[] = [];
      for (let step = 0; step < 400 && reached.size < wanted.length; step += 1) {
        await page.keyboard.press("Tab");
        const id = await page.evaluate(() => document.activeElement?.getAttribute("data-audit-id") ?? null);
        // Past the examples (the catalog, the pager): the page's own walk ends here.
        if (await page.evaluate(() => document.activeElement?.closest("[aria-label='Props, events and slots'], [aria-label='More pages']") != null)) break;
        if (id === null) continue;
        reached.add(Number(id));
        let shown = await focusVisible(page);
        for (let retry = 0; retry < 3 && !shown; retry += 1) {
          await page.waitForTimeout(100); // an outline that transitions in
          shown = await focusVisible(page);
        }
        if (!shown) {
          unfocusedLook.push(await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 100) ?? ""));
        }
      }
      // Known: the list-table demo shows 1000 rows with two Tab stops each, so the paging controls after the table are
      // about 2000 stops away (B-261205-list-long-table-tab-stops). Everything else must be reached.
      const pastTheTable = (line: string): boolean =>
        entry.slug === "list-table" && /Pages<\/button>|Load more<\/button>|<select/u.test(line);
      expect(
        wanted.filter((line) => !reached.has(Number.parseInt(line, 10)) && !pastTheTable(line)),
        "controls Tab never reached",
      ).toEqual([]);
      expect(unfocusedLook, "focused without a visible indicator").toEqual([]);

      // Escape closes an opened overlay and focus returns to the control that opened it. An overlay is something
      // visible that was not there before the key press (a page can hold a permanent dialog-like region).
      const failures: string[] = [];
      const count = await triggerCount(page);
      for (let index = 0; index < count; index += 1) {
        const trigger = examples(page).locator("button:visible, [role='button']:visible").nth(index);
        if (!(await trigger.isEnabled({ timeout: 1000 }).catch(() => false))) continue;
        const visibleBefore = await page.locator(OVERLAY).filter({ visible: true }).count();
        const before = page.url();
        const id = await trigger
          .evaluate(
            (node) => {
              node.setAttribute("data-audit-trigger", "1");
              (node as HTMLElement).focus();
              return (node as HTMLElement).innerText.trim().slice(0, 40);
            },
            undefined,
            { timeout: 1000 },
          )
          .catch(() => "");
        if (id === "" && (await page.locator("[data-audit-trigger]").count()) === 0) continue;
        await page.keyboard.press("Enter");
        if (page.url() !== before) {
          await page.goBack();
          continue;
        }
        await page.waitForTimeout(250);
        if ((await page.locator(OVERLAY).filter({ visible: true }).count()) > visibleBefore) {
          for (let attempt = 0; attempt < 2; attempt += 1) {
            await page.keyboard.press("Escape");
            await page.waitForTimeout(300);
            if ((await page.locator(OVERLAY).filter({ visible: true }).count()) <= visibleBefore) break;
          }
          if ((await page.locator(OVERLAY).filter({ visible: true }).count()) > visibleBefore) {
            failures.push(`Escape does not close the overlay opened by "${id}"`);
          } else if (!(await page.evaluate(() => document.activeElement?.hasAttribute("data-audit-trigger") === true))) {
            failures.push(`focus does not return to "${id}" after Escape`);
          }
        }
        await page.evaluate(() => {
          document.querySelector("[data-audit-trigger]")?.removeAttribute("data-audit-trigger");
        });
      }
      expect(failures).toEqual([]);
    });
  }
});

// The keys the registry's `keyboard` notes name, for the pages whose control the note describes.
test.describe("keys named in the registry notes", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test("collapsible: Enter and Space toggle the trigger and focus stays", async ({ page }) => {
    await page.goto("/#/collapsible");
    const trigger = examples(page).locator("button[aria-expanded]").first();
    await trigger.focus();
    const start = await trigger.getAttribute("aria-expanded");
    await page.keyboard.press("Enter");
    await expect(trigger).not.toHaveAttribute("aria-expanded", start ?? "");
    await page.keyboard.press("Space");
    await expect(trigger).toHaveAttribute("aria-expanded", start ?? "");
    await expect(trigger).toBeFocused();
  });

  test("accordion: opening a section closes the open one", async ({ page }) => {
    await page.goto("/#/accordion");
    const triggers = examples(page).locator("button[aria-expanded]");
    await triggers.nth(0).focus();
    await page.keyboard.press("Enter");
    await triggers.nth(1).focus();
    await page.keyboard.press("Enter");
    await expect(triggers.nth(1)).toHaveAttribute("aria-expanded", "true");
    await expect(triggers.nth(0)).toHaveAttribute("aria-expanded", "false");
  });

  test("quantity field: Up and Down step the value", async ({ page }) => {
    await page.goto("/#/quantity-field");
    const input = examples(page).locator("input").first();
    await input.focus();
    const start = await input.inputValue();
    await page.keyboard.press("ArrowUp");
    await expect(input).not.toHaveValue(start);
    await page.keyboard.press("ArrowDown");
    await expect(input).toHaveValue(start);
  });
});
