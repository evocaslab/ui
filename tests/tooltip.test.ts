// Built-in practice tests of UiTooltip: what every consumer gets by upgrading (HQ practices/shared-libraries.md,
// practices/accessibility.md; WCAG 1.4.13 content on hover or focus).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { defineComponent, h, nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";

import { UiTooltip } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const css = readFileSync(resolve(process.cwd(), "src/tooltip.css"), "utf8");

function iconButton(props: Record<string, unknown> = {}) {
  return mountAttached(UiTooltip, {
    props: { text: "Reloads the list", ...props },
    slots: { default: '<button type="button" aria-label="Refresh">R</button>' },
  });
}

const bubble = (wrapper: ReturnType<typeof iconButton>) => wrapper.get("[role=tooltip]");
const isOpen = (wrapper: ReturnType<typeof iconButton>) => !bubble(wrapper).element.hasAttribute("hidden");

function escape(target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe("UiTooltip", () => {
  it("is closed at first and has no accessibility violations (axe), closed and open", async () => {
    const wrapper = iconButton();
    expect(isOpen(wrapper)).toBe(false);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await wrapper.trigger("mouseenter");
    expect(isOpen(wrapper)).toBe(true);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("puts the bubble id into the trigger's aria-describedby and keeps the button's aria-label as its name", () => {
    const wrapper = iconButton();
    const button = wrapper.get("button");
    expect(bubble(wrapper).attributes("id")).toBeTruthy();
    expect(button.attributes("aria-describedby")).toBe(bubble(wrapper).attributes("id"));
    expect(button.attributes("aria-label")).toBe("Refresh");
    expect(bubble(wrapper).text()).toBe("Reloads the list");
  });

  it("keeps ids already in aria-describedby and removes only its own on unmount", () => {
    const wrapper = mountAttached(UiTooltip, {
      props: { text: "More" },
      slots: { default: '<button type="button" aria-describedby="hint">Save</button><span id="hint">hint</span>' },
    });
    const button = wrapper.get("button").element;
    const id = bubble(wrapper).attributes("id") ?? "";
    expect(button.getAttribute("aria-describedby")).toBe(`hint ${id}`);
    const parent = wrapper.element.parentElement;
    wrapper.unmount();
    expect(parent).not.toBeNull();
    expect(button.getAttribute("aria-describedby")).toBe("hint");
  });

  it("opens on hover and closes when the pointer leaves", async () => {
    const wrapper = iconButton();
    await wrapper.trigger("mouseenter");
    expect(isOpen(wrapper)).toBe(true);
    await wrapper.trigger("mouseleave");
    expect(isOpen(wrapper)).toBe(false);
  });

  it("opens on keyboard focus and closes on blur", async () => {
    const wrapper = iconButton();
    (wrapper.get("button").element as HTMLButtonElement).focus();
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
    (wrapper.get("button").element as HTMLButtonElement).blur();
    await nextTick();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("closes on Escape and stops it, but leaves Escape alone while closed", async () => {
    const wrapper = iconButton();
    const seen: string[] = [];
    const onDocument = (event: KeyboardEvent): void => void seen.push(event.key);
    document.addEventListener("keydown", onDocument, true);
    try {
      escape();
      expect(seen).toEqual(["Escape"]);
      await wrapper.trigger("mouseenter");
      escape(wrapper.get("button").element);
      await nextTick();
      expect(isOpen(wrapper)).toBe(false);
      expect(seen).toEqual(["Escape"]);
      escape();
      expect(seen).toEqual(["Escape", "Escape"]);
    } finally {
      document.removeEventListener("keydown", onDocument, true);
    }
  });

  it("makes the wrapper a tab stop with focusable and describes it", async () => {
    const wrapper = mountAttached(UiTooltip, { props: { text: "Visible to you only", focusable: true }, slots: { default: "Draft" } });
    const root = wrapper.element as HTMLElement;
    expect(root.getAttribute("tabindex")).toBe("0");
    expect(root.getAttribute("aria-describedby")).toBe(bubble(wrapper).attributes("id"));
    root.focus();
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
    expect((await axe.run(root, axeOptions)).violations).toEqual([]);
  });

  it("renders the content slot in the bubble instead of the text", () => {
    const wrapper = mountAttached(UiTooltip, {
      slots: { default: '<button type="button">Save</button>', content: "<strong>Ctrl+S</strong> saves" },
    });
    expect(bubble(wrapper).html()).toContain("<strong>Ctrl+S</strong>");
  });

  it("gives the slot the bubble id as describedby, to bind by hand", () => {
    const Host = defineComponent({
      setup() {
        return () =>
          h(UiTooltip, { text: "Hint" }, {
            default: ({ describedby }: { describedby: string }) => h("button", { type: "button", "aria-describedby": describedby }, "Go"),
          });
      },
    });
    const wrapper = mountAttached(Host);
    const id = wrapper.get("[role=tooltip]").attributes("id");
    expect(wrapper.get("button").attributes("aria-describedby")).toBe(id);
  });

  it("defaults to placement end (beside the control) so stacked rows stay uncovered", () => {
    const wrapper = iconButton();
    expect(wrapper.classes()).toContain("ui-tooltip--end");
    expect(css).toMatch(/\.ui-tooltip--end > \.ui-tooltip__bubble \{[^}]*inset-inline-start: calc\(100%/);
    expect(css).toMatch(/\.ui-tooltip--end > \.ui-tooltip__bubble::before \{[^}]*inset-inline-end: 100%/);
  });

  it("places the bubble at inline-start with placement start", () => {
    const wrapper = iconButton({ placement: "start" });
    expect(wrapper.classes()).toContain("ui-tooltip--start");
    expect(css).toMatch(/\.ui-tooltip--start > \.ui-tooltip__bubble \{[^}]*inset-inline-end: calc\(100%/);
    expect(css).toMatch(/\.ui-tooltip--start > \.ui-tooltip__bubble::before \{[^}]*inset-inline-start: 100%/);
  });

  it("places the bubble below with placement bottom and above with placement top", () => {
    const bottom = iconButton({ placement: "bottom" });
    expect(bottom.classes()).toContain("ui-tooltip--bottom");
    expect(css).toMatch(/\.ui-tooltip--bottom > \.ui-tooltip__bubble \{[^}]*inset-block-start/);
    const top = iconButton({ placement: "top" });
    expect(top.classes()).toContain("ui-tooltip--top");
    expect(css).toMatch(/\.ui-tooltip--top > \.ui-tooltip__bubble \{[^}]*inset-block-end/);
  });

  it("floats the bubble (no layout shift) and switches its fade off for reduced motion", () => {
    expect(css).toMatch(/\.ui-tooltip__bubble \{[^}]*position: absolute/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.ui-tooltip__bubble \{ animation: none; \}/);
    expect(css).toMatch(/\.ui-tooltip:focus-visible \{[^}]*outline: var\(--focus-ring/);
  });
});
