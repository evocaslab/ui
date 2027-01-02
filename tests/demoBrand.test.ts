// The "Use your brand" page: one list screen in three kits, one box. Vitest returns empty CSS for `?raw`, so the sheets are read from disk.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { createMemoryHistory } from "vue-router";
import { afterEach, describe, expect, it } from "vitest";

import { demoKits, scopedKitCss } from "../demo/brandKits";
import kitTokens from "../brand/generated/tokens.json";
import App from "../demo/src/App.vue";
import { createDemoRouter } from "../demo/src/router";
import { brandVuetifyThemes } from "../src";
import { brandContrastProblems } from "../src/testing";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const bridge = readFileSync(resolve(process.cwd(), "src/brand.css"), "utf8");

// Amber Studio is the library's own kit: its `?raw` import is empty in Vitest, so the file is read instead.
const tokensOf = (kit: (typeof demoKits)[number]): string => (kit.id === "amber" ? readFileSync(resolve(process.cwd(), "brand/generated/tokens.css"), "utf8") : kit.tokens);

describe("demo brand kits", () => {
  it("shows kits that pass the contrast check", () => {
    for (const kit of demoKits) expect(brandContrastProblems(tokensOf(kit), bridge), kit.id).toEqual([]);
  });

  it("are values only: custom properties on :root, never a rule on a part", () => {
    for (const kit of demoKits) {
      const css = tokensOf(kit).replaceAll(/\/\*[\s\S]*?\*\//g, "").replaceAll(/@font-face\s*\{[^}]*\}/g, "");
      for (const match of css.matchAll(/([^{};]+)\{/g)) expect((match[1] ?? "").trim(), kit.id).toMatch(/^(?::root\S*|@media \(prefers-color-scheme: dark\))$/);
      const declared = [...css.matchAll(/\{([^{}]*)\}/g)].flatMap((block) => (block[1] ?? "").split(";")).map((line) => line.split(":")[0]?.trim() ?? "");
      for (const name of declared.filter((name) => name !== "")) expect(name, kit.id).toMatch(/^(?:--(?:color|font|kit)-[a-z-]+|color-scheme)$/);
    }
  });

  it("maps every corner and density value a kit may set", () => {
    for (const name of ["kit-radius-control", "kit-radius-card", "kit-radius-chip", "kit-control-height", "kit-row-height"]) expect(bridge, name).toContain(`var(--${name}`);
    expect(bridge).toContain("max(2.75rem, var(--kit-control-height))");
  });

  it("gives a box no role of the page's own kit", () => {
    const css = scopedKitCss(demoKits[1].tokens, ".box");
    const roles = [...bridge.matchAll(/var\((--(?:color|font)-[a-z-]+)/g)].map((match) => match[1] ?? "");
    for (const role of new Set(roles)) if (!["--color-paper", "--color-ink", "--color-primary", "--color-on-primary"].includes(role)) expect(css).toContain(`${role}: initial;`);
    expect(css.indexOf("initial;")).toBeLessThan(css.indexOf("--color-paper:"));
  });

  it("wears the library's own kit by the two documented imports, in order", () => {
    const main = readFileSync(resolve(process.cwd(), "demo/src/main.ts"), "utf8");
    const tokens = main.indexOf('brand/generated/tokens.css"');
    expect(tokens).toBeGreaterThan(-1);
    expect(main.indexOf('src/brand.css"')).toBeGreaterThan(tokens);
    expect(main).toContain("brandVuetifyThemes(kitTokens)");
    expect(brandVuetifyThemes(kitTokens)["dark"]?.colors["primary"]).toBe("#FFB43A");
  });

  it("moves a kit from :root into one box, keeping the theme on the root", () => {
    const css = scopedKitCss(demoKits[1].tokens, ".box");
    expect(css).toContain(':root[data-theme="dark"] .box {');
    expect(css).toContain(':root:not([data-theme="light"]) .box {');
    expect(css).not.toMatch(/:root(\[[^\]]*\]|:not\([^)]*\))?\s*\{/);
  });

  it("keeps the list screen's structure and controls under all three kits", async () => {
    const router = createDemoRouter(createMemoryHistory());
    await router.push("/brand-kits");
    await router.isReady();
    const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
    await flushPromises();
    const screens: { structure: string[]; controls: string[] }[] = [];
    for (const kit of demoKits) {
      await wrapper.get(`[data-testid=kit-${kit.id}]`).setValue(true);
      await flushPromises();
      const list = wrapper.get("[data-testid=brand-preview] [data-testid=brand-list]").element;
      // Tags, classes and roles, not ids: a remount numbers those anew.
      const structure = [...list.querySelectorAll("*")].map((el) => [el.tagName, el.getAttribute("class") ?? "", el.getAttribute("role") ?? ""].join("|"));
      // Every element a key can reach, in document order, with its tab index and name.
      const controls = [...list.querySelectorAll("a[href], button, input, select, summary, [tabindex]")].map((el) =>
        [el.tagName, el.getAttribute("tabindex") ?? "", el.getAttribute("aria-label") ?? el.textContent.trim()].join("|"),
      );
      screens.push({ structure, controls });
    }
    const [first, ...others] = screens;
    expect(first?.controls.length).toBeGreaterThan(10);
    for (const other of others) expect(other).toEqual(first);
  });

  it("switches the box between the kits", async () => {
    const router = createDemoRouter(createMemoryHistory());
    await router.push("/brand-kits");
    await router.isReady();
    const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
    await flushPromises();
    const preview = wrapper.get("[data-testid=brand-preview]");
    expect(preview.get(".ui-brand__name").text()).toBe("Amber Studio");
    await wrapper.get("input[type=radio][value=fjord]").setValue(true);
    await flushPromises();
    expect(wrapper.get("[data-testid=brand-preview] .ui-brand__name").text()).toBe("Fjord Teal");
    const words = wrapper.get("main").text();
    expect(words).not.toContain("Every block");
    expect(words).toContain("brandVuetifyThemes(tokens)");
    expect(words).toContain("dataset.theme");
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });
});
