import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { browserPinsStore, type Pin, type PinsStore, UiPinToggle, usePins } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => {
      data.clear();
    },
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe("usePins", () => {
  it("pins at the end, unpins, and keeps the list in the store", async () => {
    const store = browserPinsStore("t", memoryStorage());
    const pins = usePins(store);
    expect(pins.toggle("orders")).toBe(true);
    expect(pins.toggle("reports?view=board", "My board")).toBe(true);
    expect(pins.pins.value).toEqual([{ location: "orders" }, { location: "reports?view=board", label: "My board" }]);
    expect(pins.isPinned("orders")).toBe(true);
    expect(pins.toggle("orders")).toBe(true);
    await flushPromises();
    expect(store.read()).toEqual([{ location: "reports?view=board", label: "My board" }]);
  });

  it("moves a pin to a new location, keeping its place and label and replacing a pin already there", () => {
    const pins = usePins(browserPinsStore("t", memoryStorage()));
    pins.toggle("a", "First");
    pins.toggle("b", "Second");
    pins.toggle("c");
    pins.relocate("b", "a");
    expect(pins.pins.value).toEqual([{ location: "a", label: "Second" }, { location: "c" }]);
    pins.relocate("missing", "c");
    pins.relocate("c", "c");
    expect(pins.pins.value).toEqual([{ location: "a", label: "Second" }, { location: "c" }]);
  });

  it("refuses a new pin once max is reached, but still unpins", () => {
    const pins = usePins(browserPinsStore("t", memoryStorage()), { max: 2 });
    pins.toggle("a");
    pins.toggle("b");
    expect(pins.canPinMore.value).toBe(false);
    expect(pins.toggle("c")).toBe(false);
    expect(pins.toggle("a")).toBe(true);
    expect(pins.canPinMore.value).toBe(true);
  });

  it("renames, moves and removes", () => {
    const pins = usePins(browserPinsStore("t", memoryStorage()));
    for (const location of ["a", "b", "c"]) pins.toggle(location);
    pins.rename("b", "  Bee  ");
    pins.move("c", "earlier");
    pins.move("a", "earlier");
    expect(pins.pins.value).toEqual([{ location: "a" }, { location: "c" }, { location: "b", label: "Bee" }]);
    pins.rename("b", "");
    pins.remove("a");
    expect(pins.pins.value).toEqual([{ location: "c" }, { location: "b" }]);
  });

  it("waits for an async read and puts the list back when a write fails", async () => {
    let fail = false;
    const written: Pin[][] = [];
    const store: PinsStore = {
      read: async () => [{ location: "a" }],
      write: async (list) => {
        if (fail) throw new Error("offline");
        written.push(list);
      },
    };
    const pins = usePins(store);
    expect(pins.ready.value).toBe(false);
    expect(pins.toggle("b")).toBe(false);
    await flushPromises();
    expect(pins.ready.value).toBe(true);
    pins.toggle("b");
    expect(pins.busy.value).toBe(true);
    await flushPromises();
    expect(pins.busy.value).toBe(false);
    expect(written).toEqual([[{ location: "a" }, { location: "b" }]]);
    fail = true;
    pins.toggle("c");
    expect(pins.pins.value.map((pin) => pin.location)).toEqual(["a", "b", "c"]);
    await flushPromises();
    expect(pins.pins.value.map((pin) => pin.location)).toEqual(["a", "b"]);
    expect(pins.error.value).toBeInstanceOf(Error);
  });

  it("ignores stored entries that are not pins", () => {
    const storage = memoryStorage();
    storage.setItem("t", JSON.stringify([{ location: "a" }, { label: "no location" }, 3, { location: "b", label: 5 }]));
    expect(browserPinsStore("t", storage).read()).toEqual([{ location: "a" }]);
  });
});

describe("UiPinToggle", () => {
  it("is a native pressed toggle button (Enter and Space click it) that emits toggle and passes axe", async () => {
    const wrapper = mountAttached(UiPinToggle, { props: { label: "Unpin Orders", pinned: true } });
    const button = wrapper.get("button");
    expect(button.attributes("aria-pressed")).toBe("true");
    expect(button.attributes("aria-label")).toBe("Unpin Orders");
    await button.trigger("click");
    expect(wrapper.emitted("toggle")).toHaveLength(1);
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("stays focusable but does nothing when full, and says why", async () => {
    const wrapper = mountAttached(UiPinToggle, { props: { label: "Pin Orders", pinned: false, full: true, fullText: "Up to 5 pins" } });
    const button = wrapper.get("button");
    expect(button.attributes("aria-disabled")).toBe("true");
    expect(button.attributes("disabled")).toBeUndefined();
    await button.trigger("click");
    expect(wrapper.emitted("toggle")).toBeUndefined();
    expect(wrapper.text()).toContain("Up to 5 pins");
    const results = await axe.run(wrapper.element, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("can still be unpinned when full, and is busy while saving", async () => {
    const wrapper = mountAttached(UiPinToggle, { props: { label: "Unpin Orders", pinned: true, full: true, busy: true } });
    const button = wrapper.get("button");
    expect(button.attributes("aria-disabled")).toBeUndefined();
    expect(button.attributes("aria-busy")).toBe("true");
    await button.trigger("click");
    expect(wrapper.emitted("toggle")).toBeUndefined();
    const idle = mountAttached(UiPinToggle, { props: { label: "Unpin Orders", pinned: true, full: true } });
    await idle.get("button").trigger("click");
    expect(idle.emitted("toggle")).toHaveLength(1);
  });
});
