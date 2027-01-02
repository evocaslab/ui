// B-261129-a11y-audit-all-components: every demo page in its opened states (axe with contrast, light and dark) and a
// keyboard walk (Tab order reaches every control, focus is visible, Escape closes an overlay and returns focus).
// `e2e/axe.spec.ts` covers each page's first state; this spec presses the page's own buttons to reach the others.
import { createRequire } from "node:module";

import { expect, test, type Page } from "@playwright/test";

import { pickDarkTheme } from "./styled";

import { pages } from "../demo/registry";

const axePath = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

/** Selector of an open overlay: a dialog, a menu or a listbox popup that is shown. */
const OVERLAY = "[role=dialog], [role=alertdialog], [role=menu], [role=listbox], dialog[open]";
/** Buttons per page that are pressed (the pages hold a handful; a cap keeps a huge one bounded). */
const MAX_BUTTONS = 14;
/** Tab presses of one walk, more than any demo page holds. */
const MAX_TABS = 600;
/** Buttons that leave the page or change the whole app (theme, language, navigation), never opened-state triggers. */
const SKIP_NAME = /^(skip|home|menu|theme|dark|light|language|reload|sign out|log out)/i;

/** Slugs the audit skips, with the reason: none yet. */
const SKIPPED: Record<string, string> = {};

async function axeFindings(page: Page): Promise<string[]> {
  await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => {
    interface Violation {
      id: string;
      nodes: { target: string[]; html: string }[];
    }
    const axe = (window as unknown as { axe: { run: (context: Document, options: object) => Promise<{ violations: Violation[] }> } }).axe; // reason: axe-core's global, injected above
    // region off: a tooltip or menu portal sits outside the landmarks by design (the Vitest axe runs turn it off too).
    return (
      await axe.run(document, {
        rules: { region: { enabled: false } },
      })
    ).violations;
  });
  return found.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => `${node.target.join(" ")} <${node.html.slice(0, 80)}>`).join(" | ")}`,
  );
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation instanceof CSSTransition)
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );
}

async function open(page: Page, slug: string, theme: "light" | "dark"): Promise<void> {
  await page.goto(`/#/${slug}`);
  await page.reload();
  await expect(page.locator(".v-main")).toBeVisible();
  if (theme === "dark") {
    await pickDarkTheme(page);
    await expect(page.locator(".v-theme--dark").first()).toBeAttached();
  }
  await page.waitForLoadState("networkidle");
}

/** Accessible names of the page's own buttons (not the drawer or the top bar), in document order. */
async function buttonNames(page: Page): Promise<string[]> {
  const names = await page.evaluate(() => {
    const scope = document.querySelector(".v-main");
    if (!scope) return [];
    return [...scope.querySelectorAll<HTMLElement>("button, [role=button]")]
      // `:disabled`, not the property: a control inside a disabled fieldset is disabled too.
      // Inert: a control inside a closed section cannot be reached until the section is opened.
      .filter((node) => node.offsetParent !== null && node.closest("[inert]") === null && !node.matches(":disabled") && node.getAttribute("aria-expanded") !== "true")
      .map((node) => (node.getAttribute("aria-label") ?? node.textContent ?? "").trim().replace(/\s+/g, " "))
      .filter((name) => name.length > 0);
  });
  return [...new Set(names)].filter((name) => !SKIP_NAME.test(name)).slice(0, MAX_BUTTONS);
}

for (const theme of ["light", "dark"] as const) {
  test.describe(`a11y states, ${theme}`, () => {
    test.use({ viewport: { width: 1280, height: 900 }, colorScheme: theme });

    for (const entry of pages) {
      if (SKIPPED[entry.slug] !== undefined) continue;
      test(`${entry.slug}: opened states have no violations and Escape returns focus`, async ({ page }) => {
        test.setTimeout(180_000);
        await open(page, entry.slug, theme);
        const names = await buttonNames(page);
        for (const name of names) {
          await open(page, entry.slug, theme);
          // Enabled only: a disabled example may carry the same name and can never take the focus back.
          const trigger = page.locator(".v-main").getByRole("button", { name, exact: true, disabled: false }).first();
          if ((await trigger.count()) === 0) continue;
          await trigger.focus();
          await trigger.press("Enter");
          await page.waitForTimeout(350);
          const overlay = page.locator(OVERLAY).filter({ visible: true }).last();
          if ((await overlay.count()) === 0) continue;
          await settle(page);
          expect.soft(await axeFindings(page), `${entry.slug} / "${name}" opened`).toEqual([]);
          await page.keyboard.press("Escape");
          await page.waitForTimeout(350);
          const stillOpen = await page.locator(OVERLAY).filter({ visible: true }).count();
          expect.soft(stillOpen, `${entry.slug} / "${name}": Escape closes the overlay`).toBe(0);
          if (stillOpen === 0) {
            const back = await trigger.evaluate((node) => node === document.activeElement || node.contains(document.activeElement));
            expect.soft(back, `${entry.slug} / "${name}": focus returns to the trigger`).toBe(true);
          }
        }
      });
    }
  });
}

test.describe("keyboard walk", () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  for (const entry of pages) {
    if (SKIPPED[entry.slug] !== undefined) continue;
    test(`${entry.slug}: Tab reaches every control with a visible focus indicator`, async ({ page }) => {
      test.setTimeout(120_000);
      await open(page, entry.slug, "light");
      const expected = await page.evaluate(() => {
        const scope = document.querySelector(".v-main");
        if (!scope) return [];
        return [...scope.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")]
          .filter((node) => {
            const style = getComputedStyle(node);
            return (
              node.offsetParent !== null &&
              node.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) &&
              node.getBoundingClientRect().width > 0 &&
              !node.closest("[popover]:not(:popover-open), details:not([open]), [hidden]") &&
              style.visibility !== "hidden" &&
              !node.matches(":disabled") &&
              node.tabIndex >= 0 &&
              !node.closest("[inert], [aria-hidden=true]")
            );
          })
          .map((node) => `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""} "${(node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 30)}"`);
      });
      await page.evaluate(() => {
        (document.activeElement as HTMLElement | null)?.blur();
        document.querySelector(".v-main")?.scrollIntoView();
      });
      const reached = new Set<string>();
      const unmarked: string[] = [];
      for (let press = 0; press < MAX_TABS; press += 1) {
        await page.keyboard.press("Tab");
        // A field's frame thickens with a transition; read it once it has arrived.
        await settle(page);
        const info = await page.evaluate(() => {
          const node = document.activeElement as HTMLElement | null;
          if (!node || node === document.body) return null;
          // The ring may sit on the control or on its wrapper (a field draws it on the box around the input). A Vuetify
          // field draws it on its frame, beside the input: a ring round the box, or the 3px border of an outlined one
          // (e2e/vuetify-field-focus-ring.spec.ts holds that rule).
          const ringed = (item: Element): boolean => {
            const look = getComputedStyle(item);
            return look.outlineStyle !== "none" && Number.parseFloat(look.outlineWidth) > 0;
          };
          const field = node.closest(".v-field.v-field--focused");
          const frame = field?.querySelector(".v-field__outline");
          const notch = field?.classList.contains("v-field--variant-outlined") ? frame?.querySelector(".v-field__outline__start") : null;
          const framed = (!!frame && ringed(frame)) || (!!notch && getComputedStyle(notch).borderTopWidth === "3px");
          const marked =
            framed ||
            [node, node.parentElement, node.parentElement?.parentElement, node.parentElement?.parentElement?.parentElement].some(
              (item) => !!item && (ringed(item) || getComputedStyle(item).boxShadow !== "none"),
            );
          const rect = node.getBoundingClientRect();
          return {
            key: `${node.tagName.toLowerCase()}${node.id ? `#${node.id}` : ""} "${(node.getAttribute("aria-label") ?? node.textContent ?? "").trim().slice(0, 30)}"`,
            marked,
            sized: rect.width > 0 && rect.height > 0,
            inMain: node.closest(".v-main") !== null,
          };
        });
        if (info === null) break;
        if (info.inMain) reached.add(info.key);
        if (!info.marked || !info.sized) unmarked.push(info.key);
      }
      expect.soft(unmarked, `${entry.slug}: focus indicator visible`).toEqual([]);
      expect.soft(
        expected.filter((key) => !reached.has(key)),
        `${entry.slug}: controls Tab never reached`,
      ).toEqual([]);
      // WCAG 2.5.3 (Label in Name): every visible control with an explicit aria-label/aria-labelledby keeps its visible text in its spoken name.
      const mismatched = await page.evaluate(() => {
        const normalize = (value: string): string => value.trim().replace(/\s+/g, " ").toLowerCase();
        const visibleText = (node: Element): string => {
          let out = "";
          for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) out += child.textContent ?? "";
            else if (child instanceof HTMLElement) {
              if (child.getAttribute("aria-hidden") === "true") continue;
              if (child.classList.contains("ui-sr") || child.classList.contains("v-btn__overlay") || child.classList.contains("v-btn__underlay")) continue;
              const style = getComputedStyle(child);
              if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") continue;
              out += visibleText(child);
            }
          }
          return out;
        };
        const spokenName = (node: HTMLElement): string | null => {
          const labelledBy = node.getAttribute("aria-labelledby");
          if (labelledBy !== null && labelledBy.trim() !== "") {
            const parts = labelledBy
              .trim()
              .split(/\s+/)
              .map((id) => document.getElementById(id)?.textContent ?? "")
              .filter(Boolean);
            if (parts.length > 0) return parts.join(" ");
          }
          const label = node.getAttribute("aria-label");
          return label !== null && label.trim() !== "" ? label : null;
        };
        const scope = document.querySelector(".v-main");
        if (!scope) return [];
        const issues: string[] = [];
        for (const node of scope.querySelectorAll<HTMLElement>(
          "button, a[href], [role=button], [role=link], [role=menuitem], [role=tab], [role=checkbox], [role=radio], [role=switch]",
        )) {
          if (node.offsetParent === null || node.closest("[inert], [aria-hidden=true], [hidden], details:not([open])") !== null) continue;
          const name = spokenName(node);
          if (name === null) continue;
          const seen = normalize(visibleText(node));
          if (seen === "") continue;
          const spoken = normalize(name);
          if (!spoken.includes(seen)) issues.push(`${node.tagName.toLowerCase()} seen="${seen}" spoken="${spoken}"`);
        }
        return issues;
      });
      expect.soft(mismatched, `${entry.slug}: visible text must be part of the spoken name`).toEqual([]);
    });
  }
});
