// A Brandforge kit on the components: `brand.css` maps the kit's roles, `brandContrastProblems` names every pair
// that fails, and `UiBrand` draws the kit's mark. The fixtures are made-up kits of three shapes: many roles, the four
// required ones plus a few, and a primary too light to draw with.
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { brandKit, brandVuetifyThemes, UiBrand, uiBrandKitKey } from "../src";
import { brandContrastProblems } from "../src/testing";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const bridge = read("src/brand.css");

type Roles = Record<string, string>;

const block = (selector: string, roles: Roles): string =>
  `${selector} {\n  color-scheme: light;\n${Object.entries(roles).map(([name, value]) => `  --color-${name}: ${value};`).join("\n")}\n}\n`;

/** A tokens.css of the shape Brandforge writes. */
const kit = (light: Roles, dark?: Roles): string =>
  dark === undefined
    ? block(":root", light)
    : `${block(":root", light)}@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme="light"])', dark)}}\n${block(':root[data-theme="dark"]', dark)}`;

const light = { paper: "#F6F7F9", ink: "#1B1F24", secondary: "#565F6B", primary: "#0B5CAD", "on-primary": "#FFFFFF" };
const dark = { paper: "#14181D", ink: "#E8ECF0", secondary: "#A3ADB8", primary: "#7DB4F0", "on-primary": "#0C1722" };
const orange = { paper: "#FFF8EF", ink: "#2B2118", primary: "#E58A3F", "on-primary": "#2B2118" };

describe("brandContrastProblems", () => {
  it("passes this library's own kit", () => {
    expect(brandContrastProblems(read("brand/generated/tokens.css"), bridge)).toEqual([]);
  });

  it("passes a kit with few roles: the rest is derived", () => {
    expect(brandContrastProblems(kit(light, dark), bridge)).toEqual([]);
  });

  it("passes a kit without on-primary, in both themes", () => {
    const { "on-primary": _light, ...noLight } = light;
    const { "on-primary": _dark, ...noDark } = dark;
    expect(brandContrastProblems(kit(noLight, noDark), bridge)).toEqual([]);
  });

  it("reads error as danger", () => {
    const problems = brandContrastProblems(kit({ ...light, error: "#F4B4B0" }), bridge);
    expect(problems.some((problem) => problem.startsWith("light: danger #f4b4b0"))).toBe(true);
  });

  it("names a primary too light to draw with, per background", () => {
    const problems = brandContrastProblems(kit(orange), bridge);
    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^light: primary #e58a3f on paper #fff8ef is \d\.\d\d:1, needs 3:1$/);
    expect(problems[1]).toContain("on surface");
  });

  it("fails a kit with text under 4.5:1", () => {
    const problems = brandContrastProblems(kit({ ...light, secondary: "#8A929C" }), bridge);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every((problem) => /^light: muted .*, needs 4\.5:1$/.test(problem))).toBe(true);
  });

  it("fails a kit with a control part under 3:1: border, focus ring, success and warning", () => {
    for (const [role, part] of [["border-strong", "border-strong"], ["focus", "focus"], ["success", "banner-success"], ["warning", "banner-warning"]] as const) {
      const problems = brandContrastProblems(kit({ ...light, [role]: "#C9CED6" }), bridge);
      expect(problems, role).toHaveLength(2);
      for (const problem of problems) expect(problem, role).toMatch(new RegExp(`^light: ${part} #c9ced6 on .*, needs 3:1$`));
    }
  });

  it("checks a hand-written kit that turns dark by the system's setting alone", () => {
    const media = `${block(":root", light)}@media (prefers-color-scheme: dark) {\n${block(':root:not([data-theme="light"])', { ...dark, secondary: "#3A4048" })}}\n`;
    const problems = brandContrastProblems(media, bridge);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every((problem) => problem.startsWith("dark: muted"))).toBe(true);
  });

  it("checks the dark theme on its own", () => {
    const problems = brandContrastProblems(kit(light, { ...dark, secondary: "#3A4048" }), bridge);
    expect(problems.length).toBeGreaterThan(0);
    expect(problems.every((problem) => problem.startsWith("dark: muted"))).toBe(true);
  });

  it("never passes a kit it cannot check", () => {
    const { ink: _ink, ...without } = light;
    expect(brandContrastProblems(kit(without), bridge)).toEqual(["light: the kit has no --color-ink"]);
    expect(brandContrastProblems(kit({ ...light, ink: "oklch(20% 0.01 250)" }), bridge).join()).toContain("cannot be read");
  });
});

describe("brand.css", () => {
  it("maps every semantic colour and font of tokens.css", () => {
    const roles = ["paper", "surface", "surface-sunken", "ink", "muted", "border-strong", "primary", "on-primary", "primary-text", "focus", "danger", "font-display", "font-body"];
    for (const role of roles) expect(bridge, role).toMatch(new RegExp(`--ui-${role}: var\\(--(color|font)-`));
  });

  it("never sets running text in --font-sans, which may ship one heavy weight only", () => {
    expect(bridge).toContain("--ui-font-body: var(--font-body, system-ui, sans-serif);");
    expect(bridge).toContain("--ui-font-display: var(--font-display, var(--font-sans,");
  });

  it("changes nothing for an app that does not import it", () => {
    const files = readdirSync(resolve(process.cwd(), "src"), { recursive: true, encoding: "utf8" }).filter((file) => /\.(css|vue|ts)$/.test(file));
    expect(files.filter((file) => /import\s[^;\n]*brand\.css/.test(read(`src/${file}`)))).toEqual([]);
  });
});

describe("UiBrand with a kit", () => {
  const files = {
    "../brand/generated/favicon.svg": "/a/favicon.svg",
    "../brand/generated/mark-dark.svg": "/a/mark-dark.svg",
    "../brand/generated/lockup.svg": "/a/lockup.svg",
    "../brand/generated/banner.svg": "/a/banner.svg",
  };
  const provide = { [uiBrandKitKey as symbol]: brandKit(files) };
  const sources = (wrapper: ReturnType<typeof mount>): string[] => wrapper.findAll(".ui-brand__logo img").map((image) => image.attributes("src") ?? "");

  it("finds the files by their Brandforge names", () => {
    expect(brandKit(files)).toEqual({ mark: "/a/favicon.svg", markDark: "/a/mark-dark.svg", lockup: "/a/lockup.svg" });
    expect(brandKit({ "x/mark.svg": "/m", "x/favicon.svg": "/f", "x/small-mark-dark.svg": "/s" })).toEqual({ mark: "/m" });
  });

  it("draws the mark for both themes, decorative", () => {
    const wrapper = mount(UiBrand, { props: { name: "Lab" }, global: { provide } });
    expect(sources(wrapper)).toEqual(["/a/favicon.svg", "/a/mark-dark.svg"]);
    expect(wrapper.findAll("img").every((image) => image.attributes("alt") === "")).toBe(true);
  });

  it("draws the lockup as the wordmark, and the mark in dark when the lockup has no dark file", () => {
    const wrapper = mount(UiBrand, { props: { name: "Lab", wordmark: true }, global: { provide } });
    expect(sources(wrapper)).toEqual(["/a/lockup.svg", "/a/mark-dark.svg"]);
    expect(wrapper.findAll(".ui-brand__logo img").map((image) => image.classes())).toEqual([["ui-brand__art--light"], ["ui-brand__art--dark"]]);
  });

  it("keeps the app's own logo slot, and draws nothing without a kit", () => {
    const own = mount(UiBrand, { props: { name: "Lab" }, slots: { logo: "<svg />" }, global: { provide } });
    expect(sources(own)).toEqual([]);
    expect(sources(mount(UiBrand, { props: { name: "Lab" } }))).toEqual([]);
  });
});

describe("brandVuetifyThemes", () => {
  const colour = (hex: string) => ({ $type: "color", $value: { hex } });

  it("builds both themes from the kit, with the bridge's fallbacks", () => {
    const themes = brandVuetifyThemes({
      color: {
        light: { paper: colour("#FFFFFF"), ink: colour("#111111"), primary: colour("#0F766E"), error: colour("#B91C1C") },
        dark: { paper: colour("#0B1220"), ink: colour("#E2E8F0"), primary: colour("#2DD4BF"), "on-primary": colour("#04201C") },
      },
    });
    expect(themes["light"]).toEqual({
      dark: false,
      colors: { background: "#FFFFFF", surface: "#FFFFFF", "on-background": "#111111", "on-surface": "#111111", primary: "#0F766E", "on-primary": "#FFFFFF", error: "#B91C1C" },
    });
    expect(themes["dark"]?.colors["on-primary"]).toBe("#04201C");
    expect(themes["dark"]?.dark).toBe(true);
  });

  it("leaves Vuetify's dark theme to a kit without one", () => {
    expect(Object.keys(brandVuetifyThemes({ color: { light: { paper: colour("#FFFFFF") } } }))).toEqual(["light"]);
  });
});
