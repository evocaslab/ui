// The framework-free parts (src/static/tokens.css, parts.css, parts.js): tokens, card, badge with tooltip, filter chips
// (B-261210-ui-static-parts-and-live-charts). The chart additions are in tests/staticChart.test.ts.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { axeOptions } from "./helpers";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const script = read("src/static/parts.js");
const partsCss = read("src/static/parts.css");
const tokensCss = read("src/static/tokens.css");
const chartCss = read("src/static/chart.css");
const page = read("demo/static-parts.html");
/** The written size number: growth needs a new number here, in `entryBudgets.json` and in docs/static-layer.md. */
const MAX_BYTES = 6 * 1024;

const markup = `<ui-chips data-target="#list" data-status="#status" data-status-text="{n} of {total} shown">
  <div role="group" aria-label="Filter by kind">
    <button type="button" class="ui-chip" data-filter="all" aria-pressed="true">All</button>
    <button type="button" class="ui-chip" data-filter="web" aria-pressed="false">Web</button>
    <button type="button" class="ui-chip" data-filter="app" aria-pressed="false">App</button>
  </div>
</ui-chips>
<p id="status" role="status"></p>
<ul id="list">
  <li data-tags="web" id="a">A</li><li data-tags="app" id="b">B</li><li data-tags="web app" id="c">C</li>
</ul>
<ui-badge><button type="button" class="ui-badge" aria-describedby="tip">Beta</button><span role="tooltip" id="tip">Still changing</span></ui-badge>
<ui-badge><button type="button" class="ui-badge" aria-describedby="tip2">Live</button><span role="tooltip" id="tip2">Deployed</span></ui-badge>`;

let loaded = false;
function mount(): void {
  document.body.innerHTML = markup;
  if (!loaded) {
    (0, eval)(script);
    loaded = true;
  }
}
afterEach(() => {
  document.body.innerHTML = "";
});

const badge = (n = 0): HTMLElement => {
  const found = document.querySelectorAll<HTMLElement>("ui-badge")[n];
  if (found === undefined) throw new Error("no badge");
  return found;
};
const button = (el: HTMLElement): HTMLButtonElement => {
  const found = el.querySelector("button");
  if (found === null) throw new Error("no button");
  return found;
};
/** A touch tap: pointerdown with a type, then the click the browser follows with. jsdom has no PointerEvent. */
function tap(el: HTMLElement, pointerType: string): void {
  const down = new Event("pointerdown", { bubbles: true });
  Object.assign(down, { pointerType });
  el.dispatchEvent(down);
  el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
}
/** Re-inserts the element, as a sorted list does: the browser then runs connectedCallback again. */
const move = (el: Element): void => void el.parentElement?.appendChild(el);
const hiddenIds = (): string[] => [...document.querySelectorAll<HTMLElement>("#list li")].filter((li) => li.hidden).map((li) => li.id);

describe("static parts: files", () => {
  it(`keep parts.js under ${String(MAX_BYTES)} bytes, plain ES2019, no network, no eval, no inline style or handler`, () => {
    expect(Buffer.byteLength(script)).toBeLessThan(MAX_BYTES);
    expect(script).not.toMatch(/^\s*(import|export)\b|\?\.|\?\?|\.replaceAll\(|\.at\(|structuredClone/m);
    expect(script).not.toMatch(/\beval\(|\bfetch\(|XMLHttpRequest|sendBeacon|https?:\/\/|\.style\b|"style"|\bon\w+=/);
  });

  it("draw no motion outside prefers-reduced-motion: no-preference", () => {
    for (const [name, css] of [["parts.css", partsCss], ["chart.css", chartCss]] as const) {
      const outside = css.replace(/@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}\n/g, "");
      expect(outside, name).not.toMatch(/\banimation\s*:|\btransition\s*:/);
    }
    expect(partsCss).toContain("prefers-reduced-motion: no-preference");
  });

  it("carry no raw colour in the parts (tokens or system colours only) and no url()", () => {
    expect(partsCss.replace(/var\([^)]*\)/g, "")).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(/i);
    expect(partsCss + tokensCss).not.toMatch(/url\(|@import/);
  });

  it("have a forced-colours and a print rule", () => {
    expect(partsCss).toContain("@media (forced-colors: active)");
    expect(partsCss).toContain("@media print");
  });

  it("tokens.css equals the colour roles of brand/generated/tokens.css, light and dark", () => {
    const brand = read("brand/generated/tokens.css");
    const roles = ["paper", "surface", "surface-sunken", "ink", "muted", "border-strong", "primary", "on-primary", "primary-text", "focus"];
    const value = (css: string, prefix: string, role: string, from: number): string => {
      const at = css.indexOf(`--${prefix}-${role}:`, from);
      return css.slice(at).split(":")[1]?.split(";")[0]?.trim().toLowerCase() ?? "";
    };
    const norm = (v: string): string => (v === "#fff" ? "#ffffff" : v);
    const lightAt = (css: string): number => css.indexOf(":root {");
    const darkAt = (css: string): number => css.indexOf(':root[data-theme="dark"]');
    for (const role of roles) {
      expect(norm(value(tokensCss, "ui", role, lightAt(tokensCss))), `light ${role}`).toBe(norm(value(brand, "color", role, lightAt(brand))));
      expect(norm(value(tokensCss, "ui", role, darkAt(tokensCss))), `dark ${role}`).toBe(norm(value(brand, "color", role, darkAt(brand))));
    }
  });

  it("the demo page has no inline script or style of its own, no handler and no third-party request", () => {
    const withoutJson = page.replace(/<script type="application\/json">[\s\S]*?<\/script>/g, "").replace(/<svg[\s\S]*?<\/svg>/g, "");
    expect(withoutJson).not.toMatch(/<style|<script(?![^>]*\bsrc=)|\bstyle=|\bon\w+=|javascript:/i);
    expect(withoutJson.replace(/xmlns="[^"]*"/g, "")).not.toMatch(/(?:src|href)="https?:/i);
    expect(page).toContain("script-src 'self'; style-src 'self'");
  });

  it("the demo page, charts included, has no inline style at all and its CSP needs no style-src-attr", () => {
    expect(page.replace(/<script type="application\/json">[\s\S]*?<\/script>/g, "")).not.toMatch(/\sstyle=/i);
    expect(page).toContain("<svg");
    expect(page).not.toContain("style-src-attr");
  });
});

describe("ui-badge", () => {
  beforeEach(mount);

  it("a touch tap opens the tooltip, a second tap and a tap elsewhere close it", () => {
    tap(button(badge(0)), "touch");
    expect(badge(0).hasAttribute("data-open")).toBe(true);
    tap(button(badge(0)), "touch");
    expect(badge(0).hasAttribute("data-open")).toBe(false);
    tap(button(badge(0)), "touch");
    tap(button(badge(1)), "touch");
    expect(badge(0).hasAttribute("data-open")).toBe(false);
    expect(badge(1).hasAttribute("data-open")).toBe(true);
    const away = new Event("pointerdown", { bubbles: true });
    document.body.dispatchEvent(away);
    expect(badge(1).hasAttribute("data-open")).toBe(false);
  });

  it("still toggles once after the element moved in the page", () => {
    mount();
    move(badge());
    tap(button(badge(1)), "touch");
    expect(badge(1).hasAttribute("data-open")).toBe(true);
  });

  it("a mouse click does not pin it (hover already shows it)", () => {
    tap(button(badge(0)), "mouse");
    expect(badge(0).hasAttribute("data-open")).toBe(false);
  });

  it("a key press on the button toggles it (a click without a pointer)", () => {
    button(badge(0)).click();
    expect(badge(0).hasAttribute("data-open")).toBe(true);
  });

  it("Escape closes an open tooltip and keeps it closed until the pointer or the focus leaves", () => {
    tap(button(badge(0)), "touch");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    expect(badge(0).hasAttribute("data-open")).toBe(false);
    expect(badge(0).hasAttribute("data-dismissed")).toBe(true);
    badge(0).dispatchEvent(new Event("pointerleave"));
    expect(badge(0).hasAttribute("data-dismissed")).toBe(false);
  });

  it("Escape closes a tooltip that the focus shows, and the focus leaving resets it", () => {
    button(badge(0)).focus();
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    expect(badge(0).hasAttribute("data-dismissed")).toBe(true);
    badge(0).dispatchEvent(new Event("focusout"));
    expect(badge(0).hasAttribute("data-dismissed")).toBe(false);
  });

  it("leaves Escape alone when no tooltip shows", () => {
    const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it("the CSS shows the tooltip on hover, focus-visible and data-open, and hides it when dismissed", () => {
    expect(partsCss).toMatch(/ui-badge\[data-open\]:not\(\[data-dismissed\]\) \[role="tooltip"\]/);
    expect(partsCss).toMatch(/ui-badge:has\(> \.ui-badge:focus-visible\):not\(\[data-dismissed\]\)/);
    expect(partsCss).toMatch(/@media \(hover: hover\) \{\s*ui-badge:hover:not\(\[data-dismissed\]\)/);
  });

  it("passes axe", async () => {
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("ui-chips", () => {
  beforeEach(mount);
  const chip = (name: string): HTMLButtonElement => {
    const found = document.querySelector<HTMLButtonElement>(`button[data-filter="${name}"]`);
    if (found === null) throw new Error(`no chip ${name}`);
    return found;
  };

  it("starts with every item shown, All pressed and the count written", () => {
    expect(hiddenIds()).toEqual([]);
    expect(chip("all").getAttribute("aria-pressed")).toBe("true");
    expect(document.querySelector("#status")?.textContent).toBe("3 of 3 shown");
  });

  it("a chip shows the items with its tag and unpresses All; a second chip adds its items", () => {
    chip("web").click();
    expect(hiddenIds()).toEqual(["b"]);
    expect(chip("web").getAttribute("aria-pressed")).toBe("true");
    expect(chip("all").getAttribute("aria-pressed")).toBe("false");
    expect(document.querySelector("#status")?.textContent).toBe("2 of 3 shown");
    chip("app").click();
    expect(hiddenIds()).toEqual([]);
  });

  it("still toggles once after the group moved in the page", () => {
    mount();
    const group = document.querySelector("ui-chips");
    if (group === null) throw new Error("no ui-chips");
    move(group);
    group.querySelector<HTMLButtonElement>('[data-filter="app"]')?.click();
    expect(hiddenIds()).toEqual(["a"]);
  });

  it("pressing the chip again, or All, shows everything again", () => {
    chip("app").click();
    expect(hiddenIds()).toEqual(["a"]);
    chip("app").click();
    expect(hiddenIds()).toEqual([]);
    chip("web").click();
    chip("all").click();
    expect(hiddenIds()).toEqual([]);
    expect(chip("web").getAttribute("aria-pressed")).toBe("false");
    expect(chip("all").getAttribute("aria-pressed")).toBe("true");
  });

  it("tells the page what is shown with a ui-chips-change event", () => {
    const seen: { tags: string[]; shown: number; total: number }[] = [];
    document.addEventListener("ui-chips-change", (e) => seen.push((e as CustomEvent<{ tags: string[]; shown: number; total: number }>).detail), { once: true });
    chip("app").click();
    expect(seen).toEqual([{ tags: ["app"], shown: 2, total: 3 }]);
  });

  it("chips are real buttons: Enter and Space work and the group has a name", () => {
    expect(chip("web").tagName).toBe("BUTTON");
    expect(document.querySelector('ui-chips [role="group"]')?.getAttribute("aria-label")).toBe("Filter by kind");
    expect(partsCss).toMatch(/^\.ui-chip \{[^}]*min-block-size: 44px/m);
  });

  it("stays hidden without script", () => {
    expect(partsCss).toContain("ui-chips:not(:defined) { display: none; }");
  });

  it("passes axe", async () => {
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});

describe("ui-card", () => {
  it("uses the card tokens with system fallbacks and has a title, body and footer part", () => {
    expect(partsCss).toMatch(/\.ui-card \{[^}]*var\(--ui-card-radius, 8px\)/);
    for (const part of [".ui-card__title", ".ui-card__body", ".ui-card__footer", ".ui-card__meta"]) expect(partsCss).toContain(part);
  });

  it("passes axe", async () => {
    document.body.innerHTML = `<article class="ui-card"><h3 class="ui-card__title">Docs</h3><p class="ui-card__body">Text</p></article>`;
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations.map((v) => v.id)).toEqual([]);
  });
});
