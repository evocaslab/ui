import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiBusyOverlay, UiStatCard, UiSummaryChips } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const mount = (component: object, props: Record<string, unknown>, slots?: Record<string, string>) =>
  mountAttached(component, { props, slots, global: { plugins: [vuetify()] } });

/** `mountAttached` types props as the component's own; these tests pass props by name. */
type Settable = { setProps: (props: Record<string, unknown>) => Promise<void> };

describe("UiStatCard", () => {
  it("is a labelled group with value and note, and axe clean", async () => {
    const w = mount(UiStatCard, { label: "Open orders", value: 12, note: "since Monday" });
    expect(w.attributes("aria-label")).toBe("Open orders");
    expect(w.find(".ui-stat__value").text()).toBe("12");
    expect(w.find(".ui-stat__note").text()).toBe("since Monday");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("UiSummaryChips", () => {
  const items = [
    { key: "failed", label: "Failed", count: 3 },
    { key: "done", label: "Done" },
  ];

  it("toggles with aria-pressed, shows a check and the count, and clears on a second press", async () => {
    const w = mount(UiSummaryChips, { items, label: "Status", modelValue: undefined, "onUpdate:modelValue": (v: string | undefined) => void (w as unknown as Settable).setProps({ modelValue: v }) });
    const [failed, done] = w.findAll("button");
    expect(failed?.text()).toBe("Failed 3");
    expect(failed?.attributes("aria-pressed")).toBe("false");
    await failed?.trigger("click");
    expect(failed?.attributes("aria-pressed")).toBe("true");
    expect(failed?.text()).toContain("✓");
    await done?.trigger("click");
    expect(failed?.attributes("aria-pressed")).toBe("false");
    await done?.trigger("click");
    expect(done?.attributes("aria-pressed")).toBe("false");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps 44 px targets", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-chips__chip \{ min-height: 44px/u);
  });
});

describe("UiBusyOverlay", () => {
  it("makes the content inert and announces while busy, and is axe clean", async () => {
    const w = mount(UiBusyOverlay, { busy: false }, { default: "<button>Save</button>" });
    expect(w.find(".ui-busy__cover").exists()).toBe(false);
    expect(w.find("[inert]").exists()).toBe(false);
    // The live region is already in the page, empty, before the work starts (it is filled, not inserted with its text).
    const region = w.find("[role=status]").element;
    expect(region.textContent).toBe("");
    await (w as unknown as Settable).setProps({ busy: true, label: "Saving" });
    expect(w.find("[role=status]").element).toBe(region);
    expect(w.find(".ui-busy__cover").text()).toBe("Saving");
    expect(w.attributes("aria-busy")).toBe("true");
    expect(w.find("[inert]").exists()).toBe(true);
    expect(w.find("[role=status]").text()).toBe("Saving");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("falls back to the shell text", async () => {
    const w = mount(UiBusyOverlay, { busy: true });
    expect(w.find("[role=status]").text()).toBe("Working…");
  });
});

describe("UiStatCard states and slots", () => {
  it("marks attention as text, shows loading and error, and renders slots", () => {
    const w = mountAttached(UiStatCard, { props: { label: "Failed", value: 3, attention: true }, slots: { icon: "<i class='ic'>!</i>", caption: "<em class='cap'>since Monday</em>", actions: "<a href='#'>Open</a>" }, global: { plugins: [vuetify()] } });
    expect(w.find(".ui-stat--attention").exists()).toBe(true);
    expect(w.text()).toContain("Needs attention");
    expect(w.find(".ic").exists() && w.find(".cap").exists() && w.find(".ui-stat__actions").exists()).toBe(true);
    const busy = mountAttached(UiStatCard, { props: { label: "Failed", loading: true }, global: { plugins: [vuetify()] } });
    expect(busy.attributes("aria-busy")).toBe("true");
    const bad = mountAttached(UiStatCard, { props: { label: "Failed", error: "No data" }, global: { plugins: [vuetify()] } });
    expect(bad.find("[role=alert]").text()).toBe("No data");
  });
});

describe("UiStatCard default slot", () => {
  it("renders the default slot and the value test id", () => {
    const w = mountAttached(UiStatCard, { props: { label: "Failed", value: 3, valueTestid: "v" }, slots: { default: "<b class='chips'>c</b>" }, global: { plugins: [vuetify()] } });
    expect(w.find(".chips").exists()).toBe(true);
    expect(w.find("[data-testid=v]").text()).toBe("3");
  });
});

describe("UiStatCard interactive", () => {
  const slotsWithActions = { actions: "<a class='act' href='#'>Open</a>" };

  it("stays a labelled group without href, pressed or a click listener", () => {
    const w = mount(UiStatCard, { label: "Failed", value: 3 }, slotsWithActions);
    expect(w.element.tagName).toBe("DIV");
    expect(w.attributes("role")).toBe("group");
    expect(w.attributes("aria-pressed")).toBeUndefined();
    expect(w.find(".act").exists()).toBe(true);
  });

  it("renders a link with href, named by label, value and note, without the actions slot, and axe clean", async () => {
    const w = mount(UiStatCard, { label: "Failed", value: 3, note: "today", href: "/orders?status=failed" }, slotsWithActions);
    expect(w.element.tagName).toBe("A");
    expect(w.attributes("href")).toBe("/orders?status=failed");
    expect(w.attributes("role")).toBeUndefined();
    expect(w.find(".ui-stat__label").attributes("aria-hidden")).toBeUndefined();
    expect(w.text()).toBe("Failed3today");
    expect(w.find(".act").exists()).toBe(false);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is a toggle button with aria-pressed when pressed is given, and axe clean in both states", async () => {
    const w = mount(UiStatCard, { label: "Failed", value: 3, pressed: false });
    expect(w.element.tagName).toBe("BUTTON");
    expect(w.attributes("type")).toBe("button");
    expect(w.attributes("aria-pressed")).toBe("false");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await (w as unknown as Settable).setProps({ pressed: true });
    expect(w.attributes("aria-pressed")).toBe("true");
    expect(w.classes()).toContain("ui-stat--pressed");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is a plain button (no aria-pressed) with only a click listener; it takes focus and reports clicks", async () => {
    let clicks = 0;
    const w = mount(UiStatCard, { label: "Failed", value: 3, onClick: () => { clicks += 1; } });
    const el = w.element as HTMLButtonElement;
    expect(el.tagName).toBe("BUTTON");
    expect(w.attributes("aria-pressed")).toBeUndefined();
    // A native <button type="button"> is activated by Enter and Space by the browser (jsdom does not synthesize it).
    el.focus();
    expect(document.activeElement).toBe(el);
    await w.trigger("click");
    expect(clicks).toBe(1);
    expect((await axe.run(el, axeOptions)).violations).toEqual([]);
  });

  it("keeps a 44 px target, a focus ring and a pressed style that is not only a colour", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-stat\.ui-stat--interactive \{[^}]*min-height: 44px/u);
    expect(css).toMatch(/\.ui-stat\.ui-stat--interactive:focus-visible \{[^}]*outline:/u);
    expect(css).toMatch(/\.ui-stat\.ui-stat--pressed \{[^}]*box-shadow: inset 0 0 0 2px/u);
  });
});

describe("UiStatCard header variant", () => {
  const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
  const slots = { icon: "<i class='ic'>!</i>" };

  it("draws the icon slot as the avatar and puts the title above the value", () => {
    const w = mount(UiStatCard, { label: "Open orders", value: 12, variant: "header" }, slots);
    expect(w.classes()).toContain("ui-stat--header");
    const children = [...w.element.children];
    const head = children[0];
    expect(head?.classList.contains("ui-stat__head")).toBe(true);
    expect(head?.querySelector(".ui-stat__icon .ic")).not.toBeNull();
    expect(head?.querySelector(".ui-stat__label")?.textContent).toBe("Open orders");
    expect(children.indexOf(w.find(".ui-stat__value").element)).toBeGreaterThan(0);
    expect(css).toMatch(/\.ui-stat--header \.ui-stat__icon \{[^}]*border-radius: 50%/u);
  });

  it("renders the default variant as before", () => {
    const w = mount(UiStatCard, { label: "Open orders", value: 12 }, slots);
    expect(w.classes()).not.toContain("ui-stat--header");
    expect(w.classes()).toEqual(["ui-stat"]);
  });

  it("reads the accent from --ui-* variables", () => {
    expect(css).toMatch(/\.ui-stat--header \{[^}]*--ui-stat-tone: var\(--ui-stat-accent, currentColor\)/u);
    expect(css).toMatch(/\.ui-stat--header\.ui-stat--attention \{[^}]*var\(--ui-stat-attention-accent, var\(--ui-error,/u);
    expect(css).toMatch(/\.ui-stat--header \.ui-stat__error \{[^}]*var\(--ui-stat-error-accent/u);
  });

  it("keeps the avatar and the attention border visible in forced colours", () => {
    const forced = css.slice(css.indexOf("@media (forced-colors: active)", css.indexOf(".ui-stat--header")));
    expect(forced).toMatch(/\.ui-stat--header \.ui-stat__icon \{[^}]*border: 1px solid CanvasText/u);
    expect(forced).toMatch(/\.ui-stat--header\.ui-stat--attention \{[^}]*border-color: Highlight/u);
  });

  it("is axe clean, also with attention and an error", async () => {
    const w = mount(UiStatCard, { label: "Failed", value: 3, variant: "header", attention: true }, slots);
    expect((await axe.run(w.element, axeOptions)).violations).toEqual([]);
    const bad = mount(UiStatCard, { label: "Failed", variant: "header", error: "No data" }, slots);
    expect((await axe.run(bad.element, axeOptions)).violations).toEqual([]);
  });
});

describe("look variables", () => {
  it("fields, cards and errors read --ui-* variables and a material preset exists", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8") + readFileSync(resolve(process.cwd(), "src/forms/fields.css"), "utf8");
    for (const v of ["--ui-field-border", "--ui-field-focus", "--ui-card-shadow", "--ui-alert-bg"]) expect(css).toContain(v);
    expect(css).toContain(".ui-material");
  });
});

describe("UiSummaryChips with several filters", () => {
  it("toggles each chip on its own through update:selected", async () => {
    const items = [{ key: "a", label: "A" }, { key: "b", label: "B" }];
    const wrapper = mount(UiSummaryChips, { items, selected: ["a"] });
    const buttons = wrapper.findAll("button");
    expect(buttons.map((b) => b.attributes("aria-pressed"))).toEqual(["true", "false"]);
    await buttons[1]?.trigger("click");
    await buttons[0]?.trigger("click");
    expect(wrapper.emitted("update:selected")).toEqual([[["a", "b"]], [[]]]);
  });
});
