// The "Use your brand" page: two kits, one box. Vitest returns empty CSS for `?raw`, so the sheets are read from disk.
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

const bridge = readFileSync(resolve(process.cwd(), "src/brandforge.css"), "utf8");

describe("demo brand kits", () => {
  it("shows kits that pass the contrast check", () => {
    expect(brandContrastProblems(demoKits[1].tokens, bridge)).toEqual([]);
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
    expect(main.indexOf('src/brandforge.css"')).toBeGreaterThan(tokens);
    expect(main).toContain("brandVuetifyThemes(kitTokens)");
    expect(brandVuetifyThemes(kitTokens)["dark"]?.colors["primary"]).toBe("#FFB43A");
  });

  it("moves a kit from :root into one box, keeping the theme on the root", () => {
    const css = scopedKitCss(demoKits[1].tokens, ".box");
    expect(css).toContain(':root[data-theme="dark"] .box {');
    expect(css).toContain(':root:not([data-theme="light"]) .box {');
    expect(css).not.toMatch(/:root(\[[^\]]*\]|:not\([^)]*\))?\s*\{/);
  });

  it("switches the box between the two kits", async () => {
    const router = createDemoRouter(createMemoryHistory());
    await router.push("/use-your-brand");
    await router.isReady();
    const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
    await flushPromises();
    const preview = wrapper.get("[data-testid=brand-preview]");
    expect(preview.get(".ui-brand__name").text()).toBe("ui");
    await wrapper.get("input[type=radio][value=harbor]").setValue(true);
    await flushPromises();
    expect(wrapper.get("[data-testid=brand-preview] .ui-brand__name").text()).toBe("Harbor");
    const words = wrapper.get("main").text();
    expect(words).not.toContain("Every block");
    expect(words).toContain("brandVuetifyThemes(tokens)");
    expect(words).toContain("dataset.theme");
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });
});
