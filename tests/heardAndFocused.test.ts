// What a screen reader hears and where the keyboard stays: a live region is in the page before its text, a busy control
// keeps the focus, an error that arrives while the user is in the field is said, sizes follow the page's language.
import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { h } from "vue";

import { formatBytes, UiActionButton, UiBanner, UiFileInput, UiIconButton, UiListState, UiRefreshButton, UiSelectField, UiTextField, UiUpdatePrompt } from "../src";
import type { UiFileEntry } from "../src";
import { cleanup, mountAttached, setProps } from "./helpers";

const ICON = "M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12Z";

/** The texts in the shared live region now. */
const said = (): string[] => [...document.querySelectorAll("[data-ui-announcer] > *")].map((line) => line.textContent);

/** Live `status` boxes that hold text: right after a mount, a screen reader may never read them. */
const filledAtInsertion = (): string[] =>
  [...document.querySelectorAll('[role="status"]:not([aria-live="off"])')].map((box) => box.textContent.trim()).filter((text) => text !== "");

/** Let the late text arrive (it waits so that the region is known to the screen reader first). */
async function wait(ms = 200): Promise<void> {
  await flushPromises();
  vi.advanceTimersByTime(ms);
  await flushPromises();
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  document.documentElement.lang = "";
});

describe("a busy control keeps the focus", () => {
  const cases = [
    { name: "UiActionButton", component: UiActionButton, props: {}, slots: { default: "Save" } },
    { name: "UiIconButton", component: UiIconButton, props: { icon: ICON, name: "Delete row 3", tip: "Delete" }, slots: {} },
    { name: "UiFileInput", component: UiFileInput, props: { label: "Files" }, slots: {} },
  ];
  for (const { name, component, props, slots } of cases) {
    it(name, async () => {
      const wrapper = mountAttached(component, { props: { ...props, busy: false }, slots });
      const button = document.querySelector("button");
      if (button === null) throw new Error("no button");
      button.focus();
      await setProps(wrapper, { busy: true });
      // jsdom leaves the focus on a disabled button; a browser drops it to the page.
      expect(button.disabled).toBe(false);
      expect(button.getAttribute("aria-disabled")).toBe("true");
      expect(document.activeElement).toBe(button);
      await setProps(wrapper, { busy: false });
      expect(button.hasAttribute("aria-disabled")).toBe(false);
      expect(document.activeElement).toBe(button);
    });
  }

  it("UiRefreshButton stays enabled while loading and ignores presses", async () => {
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "held", loading: true, modelValue: 0 } });
    const button = wrapper.get("button");
    expect(button.element.disabled).toBe(false);
    expect(button.attributes("aria-disabled")).toBe("true");
    await button.trigger("click");
    expect(wrapper.emitted("refresh")).toBeUndefined();
  });

  it("a control that removes itself hands the focus to the next one", async () => {
    const wrapper = mountAttached(UiUpdatePrompt, { props: { available: true, dismissible: true } });
    const after = document.body.appendChild(document.createElement("button"));
    const later = document.querySelectorAll<HTMLButtonElement>(".ui-update button")[1];
    later?.focus();
    await setProps(wrapper, { available: false });
    await flushPromises();
    expect(document.activeElement).toBe(after);
    after.remove();
  });

  it("UiActionButton ignores presses then, and does not send its form", async () => {
    let clicks = 0;
    let sent = 0;
    const wrapper = mountAttached(
      { props: ["busy"], render: (self: { busy: boolean }) => h("form", { onSubmit: (event: Event) => { event.preventDefault(); sent += 1; } }, h(UiActionButton, { type: "submit", busy: self.busy, onClick: () => (clicks += 1) }, () => "Save")) },
      { props: { busy: false } },
    );
    const button = wrapper.get<HTMLButtonElement>("button").element;
    button.focus();
    // Vue drops a click in the same millisecond its listener was attached, once another listener on the button saw it.
    const mounted = Date.now();
    await vi.waitUntil(() => Date.now() > mounted);
    button.click();
    expect([clicks, sent]).toEqual([1, 1]);
    await setProps(wrapper, { busy: true });
    button.click();
    expect([clicks, sent]).toEqual([1, 1]);
  });

  it("UiActionButton is never `disabled` while busy: without the focus, or when the app disables it too", async () => {
    const wrapper = mountAttached(UiActionButton, { props: { busy: false }, slots: { default: "Save" } });
    const button = wrapper.get<HTMLButtonElement>("button").element;
    await setProps(wrapper, { busy: true, disabled: true });
    expect([button.disabled, button.getAttribute("aria-disabled"), button.getAttribute("aria-busy")]).toEqual([false, "true", "true"]);
    button.focus();
    await setProps(wrapper, { busy: false, disabled: false });
    expect([button.disabled, button.hasAttribute("aria-disabled"), document.activeElement === button]).toEqual([false, false, true]);
  });

  it("says that the work runs, and stops saying it when the work ends", async () => {
    const wrapper = mountAttached(UiActionButton, { props: { busy: false }, slots: { default: "Save" } });
    await wait();
    expect(said()).toEqual([]);
    await setProps(wrapper, { busy: true });
    await wait();
    expect(said()).toEqual(["Save: Working…"]);
    await setProps(wrapper, { busy: false });
    expect(said()).toEqual([]);
    const icon = mountAttached(UiIconButton, { props: { icon: ICON, name: "Delete row 3", tip: "Delete" } });
    await setProps(icon, { busy: true });
    await wait();
    expect(said()).toEqual(["Delete row 3: Working…"]);
  });

  it("says the button's own busy label when the app changes it", async () => {
    const Host = { props: ["busy"], render: (self: { busy: boolean }) => h(UiActionButton, { busy: self.busy }, () => (self.busy ? "Saving" : "Save")) };
    const wrapper = mountAttached(Host, { props: { busy: false } });
    await setProps(wrapper, { busy: true });
    await wait();
    expect(said()).toEqual(["Saving"]);
  });

  it("UiFileInput opens no picker then", async () => {
    const wrapper = mountAttached(UiFileInput, { props: { label: "Files", busy: false } });
    const chooser = wrapper.get<HTMLButtonElement>("button").element;
    const opened = vi.spyOn(wrapper.get<HTMLInputElement>("input").element, "click");
    chooser.focus();
    await setProps(wrapper, { busy: true });
    chooser.click();
    expect(opened).not.toHaveBeenCalled();
  });
});

describe("no live region arrives with its text", () => {
  for (const [status, words] of [["loading", "Loading"], ["empty", "Nothing here"], ["no-results", "Status: Open"]] as const) {
    it(`UiListState ${status}`, async () => {
      mountAttached(UiListState, { props: { status, active: [{ key: "status", label: "Status", text: "Open" }] }, slots: status === "empty" ? { empty: "<p>Nothing here</p><button>Add</button>" } : {} });
      expect(filledAtInsertion()).toEqual([]);
      await flushPromises();
      // The region is there first, empty.
      expect(document.querySelectorAll("[data-ui-announcer]")).toHaveLength(1);
      expect(said()).toEqual([]);
      await wait();
      expect(said()).toHaveLength(1);
      expect(said()[0]).toContain(words);
      expect(said()[0]).not.toContain("Add");
    });
  }

  it("UiListState says each new state, and nothing of a state that is already over", async () => {
    const wrapper = mountAttached(UiListState, { props: { status: "loading", active: [] } });
    await setProps(wrapper, { status: "no-results" });
    await wait();
    expect(said()).toHaveLength(1);
    expect(said()[0]).not.toContain("Loading");
    await setProps(wrapper, { status: "error" });
    await wait();
    expect(said()).toEqual([]);
    expect(wrapper.element.parentElement?.querySelector('[role="alert"]')).not.toBeNull();
  });

  it("two lists that say the same are heard once", async () => {
    for (const _ of [1, 2]) mountAttached(UiListState, { props: { status: "loading" } });
    await wait();
    expect(said()).toHaveLength(1);
  });

  it("UiBanner", async () => {
    const wrapper = mountAttached(UiBanner, { props: { tone: "success", title: "Saved", dismissible: true }, slots: { default: "All changes are stored." } });
    expect(filledAtInsertion()).toEqual([]);
    await wait();
    expect(said()).toEqual(["Saved All changes are stored."]);
    // From here on its own region is live, for a text that changes later.
    expect(wrapper.get('[role="status"]').attributes("aria-live")).toBeUndefined();
  });

  it("the region of a component in a dialog is in that dialog, and its text goes away", async () => {
    const wrapper = mountAttached({ render: () => h("div", { role: "dialog", "aria-modal": "true" }, h(UiListState, { status: "loading" })) });
    await wait();
    expect(wrapper.element.querySelectorAll("[data-ui-announcer] > *")).toHaveLength(1);
    await wait(10_000);
    expect(said()).toEqual([]);
  });
});

describe("an error that arrives while the user is in the field", () => {
  it("is said once", async () => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Name" } });
    wrapper.get<HTMLInputElement>("input").element.focus();
    await setProps(wrapper, { error: "This name is taken." });
    await wait(1000);
    expect(said()).toEqual(["This name is taken."]);
  });

  it("is left to the field's own description when the focus is elsewhere or moves on", async () => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Name" } });
    await setProps(wrapper, { error: "This name is taken." });
    await wait(1000);
    expect(said()).toEqual([]);
    const input = wrapper.get<HTMLInputElement>("input").element;
    input.focus();
    await setProps(wrapper, { error: "Too long." });
    input.blur();
    await wait(1000);
    expect(said()).toEqual([]);
  });

  it("is not said when it is gone before the pause", async () => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Name" } });
    wrapper.get<HTMLInputElement>("input").element.focus();
    await setProps(wrapper, { error: "Too short." });
    await setProps(wrapper, { error: undefined });
    await wait(1000);
    expect(said()).toEqual([]);
  });
});

describe("UiFileInput", () => {
  const entry = (name: string, state: NonNullable<UiFileEntry["state"]>): UiFileEntry => ({ id: name, file: new File(["x"], name), state });

  it("says when an upload is done", async () => {
    const wrapper = mountAttached(UiFileInput, { props: { label: "Files", items: [entry("a.txt", "uploading"), entry("b.txt", "uploading"), entry("old.txt", "done")] } });
    await wait();
    expect(said()).toEqual([]);
    await setProps(wrapper, { items: [entry("a.txt", "done"), entry("b.txt", "uploading"), entry("old.txt", "done")] });
    await wait();
    expect(said()).toEqual(["Uploaded a.txt"]);
  });

  it("counts uploads that end together", async () => {
    const wrapper = mountAttached(UiFileInput, { props: { label: "Files", items: [entry("a.txt", "uploading"), entry("b.txt", "uploading")] } });
    await setProps(wrapper, { items: [entry("a.txt", "done"), entry("b.txt", "uploading")] });
    await setProps(wrapper, { items: [entry("a.txt", "done"), entry("b.txt", "done")] });
    await wait();
    expect(said()).toEqual(["Uploaded 2"]);
  });

  it("writes sizes in the page's language", () => {
    const spaced = (bytes: number): string => formatBytes(bytes).replace(/\s/gu, " ");
    expect(spaced(1536)).toBe("1.5 KB");
    document.documentElement.lang = "uk";
    expect([999, 1536, 25_000_000].map(spaced)).toEqual(["999 Б", "1,5 кБ", "25 МБ"]);
    document.documentElement.lang = "not a language";
    expect(spaced(1536)).toBe("1.5 KB");
  });
});

describe("UiSelectField readonly", () => {
  it("blocks the keys that open or change it and lets the others through", () => {
    const wrapper = mountAttached(UiSelectField, { props: { label: "Size", options: [{ value: "s", title: "Small" }], readonly: true } });
    const select = wrapper.get("select").element;
    const blocked = (key: string, init: KeyboardEventInit = {}): boolean => !select.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    for (const key of ["ArrowDown", "ArrowUp", "ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown", "Enter", " ", "F4", "s"]) expect(blocked(key), key).toBe(true);
    for (const key of ["Escape", "Tab", "F1", "F5"]) expect(blocked(key), key).toBe(false);
    expect(blocked("s", { ctrlKey: true })).toBe(false);
    expect(blocked("ArrowDown", { altKey: true })).toBe(true);
  });
});
