// Built-in practice tests of UiHelpHint and the `help` keys of the list definition: what every consumer gets by
// upgrading (HQ practices/accessibility.md: content on hover or focus, WCAG 1.4.13; touch works without hover).
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { defineComponent, h, nextTick, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { defineList, UiFiltersPanel, UiHelpHint, UiListView, UiQuickFilters, UiSortChips, UiTextField, UiViewMenu, useList, type List } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  vi.unstubAllGlobals();
  cleanup();
});

const css = readFileSync(resolve(process.cwd(), "src/helpHint.css"), "utf8");

function hint(props: Record<string, unknown> = {}) {
  return mountAttached(UiHelpHint, { props: { text: "Rows changed in the last week", about: "Recent", ...props } });
}
type Hint = ReturnType<typeof hint>;
const bubble = (wrapper: Hint) => wrapper.get("[role=tooltip]");
const isOpen = (wrapper: Hint) => !bubble(wrapper).element.hasAttribute("hidden");
const button = (wrapper: Hint) => wrapper.get("button").element as HTMLButtonElement;

function key(name: string, target: EventTarget = document.body): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true });
  target.dispatchEvent(event);
  return event;
}

describe("UiHelpHint", () => {
  it("is closed at first and has no accessibility violations (axe), closed and open", async () => {
    const wrapper = hint();
    expect(isOpen(wrapper)).toBe(false);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await wrapper.trigger("mouseenter");
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is one button named 'About <about>' whose description is the text, read even while closed", () => {
    const wrapper = hint();
    expect(wrapper.findAll("button")).toHaveLength(1);
    expect(button(wrapper).getAttribute("aria-label")).toBe("About Recent");
    expect(button(wrapper).getAttribute("aria-describedby")).toBe(bubble(wrapper).attributes("id"));
    expect(bubble(wrapper).text()).toBe("Rows changed in the last week");
    expect(button(wrapper).tabIndex).toBe(0);
  });

  it("names itself 'Help' without `about`, and `label` overrides the name", () => {
    expect(button(hint({ about: "" })).getAttribute("aria-label")).toBe("Help");
    expect(button(hint({ label: "What counts as recent?" })).getAttribute("aria-label")).toBe("What counts as recent?");
  });

  it("takes rich content from the content slot", () => {
    const wrapper = mountAttached(UiHelpHint, { props: { about: "Recent" }, slots: { content: "<strong>Seven</strong> days" } });
    expect(wrapper.get("[role=tooltip] strong").text()).toBe("Seven");
  });

  it("opens on hover and closes when the pointer leaves (desktop)", async () => {
    const wrapper = hint();
    await wrapper.trigger("mouseenter");
    expect(isOpen(wrapper)).toBe(true);
    await wrapper.trigger("mouseleave");
    expect(isOpen(wrapper)).toBe(false);
  });

  it("opens on keyboard focus and closes on blur", async () => {
    const wrapper = hint();
    button(wrapper).focus();
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
    button(wrapper).blur();
    await nextTick();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("toggles on a tap: the first opens (focus and click together), the second closes it", async () => {
    const wrapper = hint();
    // A tap focuses the button, fires an emulated mouseenter, then a click.
    button(wrapper).focus();
    await wrapper.trigger("mouseenter");
    await wrapper.get("button").trigger("click");
    expect(isOpen(wrapper)).toBe(true);
    await wrapper.get("button").trigger("click");
    expect(isOpen(wrapper)).toBe(false);
    // Focus and hover are still on it; it stays closed until they leave, then opens again on the next focus.
    button(wrapper).blur();
    await wrapper.trigger("mouseleave");
    button(wrapper).focus();
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
  });

  it("stays open after a click (pinned) and closes on a tap elsewhere", async () => {
    const wrapper = hint();
    await wrapper.get("button").trigger("click");
    expect(isOpen(wrapper)).toBe(true);
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await nextTick();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("closes on Escape and stops it; a closed hint lets Escape through to a parent dialog", async () => {
    const wrapper = hint();
    button(wrapper).focus();
    await nextTick();
    expect(isOpen(wrapper)).toBe(true);
    const parent = vi.fn();
    document.body.addEventListener("keydown", parent);
    key("Escape", button(wrapper));
    await nextTick();
    expect(isOpen(wrapper)).toBe(false);
    expect(parent).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(button(wrapper));
    key("Escape", button(wrapper));
    expect(parent).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("keydown", parent);
  });

  it("floats at fixed coordinates (no layout jump), has a 24 px button with a 44 px touch area and no motion when reduced", () => {
    expect(css).toMatch(/\.ui-help__bubble \{[^}]*position: fixed;/u);
    expect(css).toMatch(/\.ui-help__btn \{[^}]*inline-size: 1\.5rem;[^}]*block-size: 1\.5rem;/u);
    expect(css).toMatch(/@media \(pointer: coarse\) \{\s*\.ui-help__btn::after \{[^}]*inset: -0\.625rem;/u);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.ui-help__bubble \{ animation: none; \}/u);
  });

  it("goes to the top layer (popover) so a scrolling panel never clips it", () => {
    expect(bubble(hint()).attributes("popover")).toBe("manual");
  });
});

interface Row {
  id: string;
  status: string;
  age: number;
}

const definition = defineList<Row>({
  id: "test.help",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", pinned: true },
    { key: "status", label: "Status", sortable: true, help: "Where the row is in its workflow." },
    { key: "age", label: "Age", sortable: true },
  ],
  filters: [
    { key: "status", label: "Status", kind: "select", help: "Only rows in this state.", options: [{ value: "open", label: "Open" }] },
    { key: "age", label: "Age", kind: "text" },
  ],
  quickFilters: [
    { key: "open", label: "Open", help: "Rows nobody has closed yet.", filters: { status: ["open"] } },
    { key: "plain", label: "Plain", filters: { status: ["open"] } },
  ],
  sorts: [{ key: "newest", label: "Newest first", help: "By creation time, newest on top." }],
});

async function mountList(component: Component, view: "table" | "cards" = "table") {
  // Wide screen: the table stays a table and the View menu shows its groups inline.
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: !query.includes("max-width"), addEventListener: () => undefined, removeEventListener: () => undefined }));
  localStorage.clear();
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([{ id: "1", status: "open", age: 3 }]), total: ref(1) });
      list.prefs.view = view;
      return () => h(component, { list });
    },
  });
  const wrapper = mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, list };
}

describe("help on filters, sorts and fields", () => {
  it("filters panel: a filter with help gets a hint by its label, and the group is named by the label alone", async () => {
    const { wrapper } = await mountList(UiFiltersPanel as Component);
    const fieldsets = wrapper.findAll("fieldset");
    const [status, age] = fieldsets;
    expect(status?.find("legend [data-help-hint]").attributes("aria-label")).toBe("About Status");
    const labelledBy = status?.attributes("aria-labelledby") ?? "";
    expect(document.getElementById(labelledBy)?.textContent).toBe("Status");
    expect(age?.find("[data-help-hint]").exists()).toBe(false);
    expect(age?.attributes("aria-labelledby")).toBeUndefined();
    (wrapper.get("details").element as HTMLDetailsElement).open = true;
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("quick filters: a hint after a chip with help only", async () => {
    const { wrapper } = await mountList(UiQuickFilters as Component);
    const hints = wrapper.findAll("[data-help-hint]");
    expect(hints).toHaveLength(1);
    expect(hints[0]?.attributes("aria-label")).toBe("About Open");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("view menu: a hint for the chosen order when it has help", async () => {
    const { wrapper, list } = await mountList(UiViewMenu as Component, "cards");
    expect(wrapper.find("[data-sort-help]").exists()).toBe(false);
    list.query.sort = { key: "newest", direction: "asc" };
    await flushPromises();
    expect(wrapper.get("[data-sort-help] [data-help-hint]").attributes("aria-label")).toBe("About Newest first");
    list.query.sort = { key: "status", direction: "asc" };
    await flushPromises();
    expect(wrapper.get("[data-sort-help] [role=tooltip]").text()).toBe("Where the row is in its workflow.");
    list.query.sort = { key: "age", direction: "asc" };
    await flushPromises();
    expect(wrapper.find("[data-sort-help]").exists()).toBe(false);
  });

  it("table: a hint after the header of a column with help; a click on it does not sort", async () => {
    const { wrapper, list } = await mountList(UiListView as Component);
    const th = wrapper.get("th[data-key='status']");
    await th.get("[data-help-hint]").trigger("click");
    expect(list.query.sort).toBeNull();
    expect(wrapper.find("th[data-key='age'] [data-help-hint]").exists()).toBe(false);
  });

  it("UiSortChips: `help` adds a hint to a described field's chip", () => {
    const wrapper = mountAttached(UiSortChips, {
      props: {
        fields: ["name", "age"],
        label: (field: string) => field.toUpperCase(),
        help: (field: string) => (field === "name" ? "Alphabetical, ignoring case." : undefined),
        modelValue: [
          { field: "name", desc: false },
          { field: "age", desc: false },
        ],
      },
    });
    const hints = wrapper.findAll("[data-help-hint]");
    expect(hints).toHaveLength(1);
    expect(hints[0]?.attributes("aria-label")).toBe("About NAME");
  });

  it("UiTextField: `help` adds a hint at the end of the box that stays out of the input's name", async () => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Slug", help: "Lowercase letters and dashes; shown in the URL." } });
    expect(wrapper.get("[data-help-hint]").attributes("aria-label")).toBe("About Slug");
    expect(wrapper.get("label").text()).toBe("Slug");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
