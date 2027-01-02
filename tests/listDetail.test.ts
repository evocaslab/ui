// UiListDetail and headingLevel on UiPageHeader / UiPageDetail: push on first open, replace when switching items,
// close back vs direct link, Escape closes, focus moves to heading and returns to opener, and one visible h1.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";

import { UiListDetail } from "../src/layouts";
import { UiPageDetail, UiPageHeader } from "../src";
import { axeOptions, cleanup, mountAttached, setProps } from "./helpers";

let boxWidth = 1000;
const resizes: (() => void)[] = [];
const originalObserver = globalThis.ResizeObserver;
const originalWidth = Object.getOwnPropertyDescriptor(Element.prototype, "clientWidth");

beforeEach(() => {
  boxWidth = 1000;
  resizes.length = 0;
  Object.defineProperty(Element.prototype, "clientWidth", { configurable: true, get: () => boxWidth });
  globalThis.ResizeObserver = class implements ResizeObserver {
    constructor(callback: ResizeObserverCallback) {
      resizes.push(() => {
        callback([], this);
      });
    }
    observe(): void {
      // The test invokes resizes manually.
    }
    unobserve(): void {
      // Nothing observed.
    }
    disconnect(): void {
      // Nothing to release.
    }
  };
});

afterEach(() => {
  cleanup();
  globalThis.ResizeObserver = originalObserver;
  if (originalWidth) Object.defineProperty(Element.prototype, "clientWidth", originalWidth);
});

async function resize(width: number): Promise<void> {
  boxWidth = width;
  for (const call of resizes) call();
  await flushPromises();
}

const items = [
  { id: "1", title: "Order 1" },
  { id: "2", title: "Order 2" },
  { id: "3", title: "Order 3" },
  { id: "4", title: "Order 4" },
  { id: "5", title: "Order 5" },
];

function makeHost(initialId?: string) {
  const opens: Array<{ id: string; replace: boolean }> = [];
  const closes: Array<{ back: boolean }> = [];
  const id = ref<string | undefined>(initialId);

  const Host = defineComponent({
    setup: () => () =>
      h(
        UiListDetail,
        {
          itemId: id.value,
          detailLabel: "Order details",
          onOpen: (nextId: string, options: { replace: boolean }) => {
            opens.push({ id: nextId, replace: options.replace });
            id.value = nextId;
          },
          onClose: (options: { back: boolean }) => {
            closes.push(options);
            id.value = undefined;
          },
        },
        {
          list: ({ open }: { open: (itemId: string) => void }) => [
            h("h1", "Orders"),
            ...items.map((item) =>
              h("button", { type: "button", "data-open": item.id, onClick: () => open(item.id) }, item.title),
            ),
          ],
          detail: ({ itemId, headingLevel, close }: { itemId: string; headingLevel: 1 | 2; close: () => void }) =>
            h(
              UiPageDetail,
              { title: `Order ${itemId}`, headingLevel, status: "ready" },
              {
                actions: () => h("button", { type: "button", "data-close": "", onClick: close }, "Close"),
                default: () => h("p", `Body for ${itemId}`),
              },
            ),
          empty: () => h("p", "Pick an order"),
        },
      ),
  });

  return { Host, id, opens, closes };
}

describe("UiPageHeader and UiPageDetail headingLevel", () => {
  it("renders h1 by default and h2 when headingLevel is 2", () => {
    const first = mountAttached(UiPageHeader, { props: { title: "Orders" } });
    expect(first.findAll("h1")).toHaveLength(1);
    expect(first.findAll("h2")).toHaveLength(0);
    first.unmount();

    const second = mountAttached(UiPageHeader, { props: { title: "Order 1", headingLevel: 2 } });
    expect(second.findAll("h1")).toHaveLength(0);
    expect(second.findAll("h2")).toHaveLength(1);
    second.unmount();

    const detail = mountAttached(UiPageDetail, {
      props: { title: "Order 1", status: "ready", headingLevel: 2 },
      slots: { default: () => h("p", "Details") },
    });
    expect(detail.findAll("h1")).toHaveLength(0);
    expect(detail.findAll("h2")).toHaveLength(1);
  });
});

describe("UiListDetail", () => {
  it("pushes the first open and replaces subsequent opens so one Back returns to the list", async () => {
    const { Host, opens, closes } = makeHost();
    const wrapper = mountAttached(Host);
    await flushPromises();

    for (const item of items) {
      await wrapper.get(`[data-open='${item.id}']`).trigger("click");
      await flushPromises();
    }

    expect(opens).toEqual([
      { id: "1", replace: false },
      { id: "2", replace: true },
      { id: "3", replace: true },
      { id: "4", replace: true },
      { id: "5", replace: true },
    ]);

    await wrapper.get("[data-close]").trigger("click");
    expect(closes).toEqual([{ back: true }]);
  });

  it("emits back false when closing an item opened from a direct link", async () => {
    const { Host, closes } = makeHost("3");
    const wrapper = mountAttached(Host);
    await flushPromises();

    await wrapper.get("[data-close]").trigger("click");
    expect(closes).toEqual([{ back: false }]);
  });

  it("moves focus to the detail heading on open and returns it to the opener on close", async () => {
    const { Host } = makeHost();
    const wrapper = mountAttached(Host);
    await flushPromises();

    const trigger = wrapper.get<HTMLButtonElement>("[data-open='2']");
    trigger.element.focus();
    await trigger.trigger("click");
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("Order 2");

    await wrapper.get("[data-close]").trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(trigger.element);
  });

  it("moves focus to the heading when the open item is opened again", async () => {
    const { Host } = makeHost("2");
    const wrapper = mountAttached(Host);
    await flushPromises();

    const trigger = wrapper.get<HTMLButtonElement>("[data-open='2']");
    trigger.element.focus();
    await trigger.trigger("click");
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("Order 2");
  });

  it("moves focus to the heading when switching items after a direct link", async () => {
    const { Host } = makeHost("3");
    const wrapper = mountAttached(Host);
    await flushPromises();

    const trigger = wrapper.get<HTMLButtonElement>("[data-open='4']");
    trigger.element.focus();
    await trigger.trigger("click");
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("Order 4");
  });

  it("returns focus to the opener when one pane shows", async () => {
    boxWidth = 390;
    const { Host } = makeHost();
    const wrapper = mountAttached(Host);
    await flushPromises();

    const trigger = wrapper.get<HTMLButtonElement>("[data-open='2']");
    trigger.element.focus();
    await trigger.trigger("click");
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("Order 2");

    const back = wrapper.get<HTMLButtonElement>("[data-close]");
    back.element.focus();
    await back.trigger("click");
    await flushPromises();
    expect(document.activeElement).toBe(trigger.element);
  });

  it("closes on Escape inside the detail pane, but not inside an input", async () => {
    const closes: Array<{ back: boolean }> = [];
    const wrapper = mountAttached(
      defineComponent({
        setup: () => () =>
          h(
            UiListDetail,
            { itemId: "1", detailLabel: "Order details", onClose: (options: { back: boolean }) => closes.push(options) },
            {
              list: () => h("h1", "Orders"),
              detail: () => [h("h2", "Order 1"), h("input", { "aria-label": "Note" })],
            },
          ),
      }),
    );
    await flushPromises();

    await wrapper.get("input").trigger("keydown", { key: "Escape" });
    expect(closes).toEqual([]);

    await wrapper.get("section[aria-label='Order details']").trigger("keydown", { key: "Escape" });
    expect(closes).toEqual([{ back: false }]);
  });

  it("keeps the item open on resize and keeps one h1 when side by side", async () => {
    const { Host, id } = makeHost("2");
    const wrapper = mountAttached(Host);
    await flushPromises();

    expect(wrapper.findAll("h1")).toHaveLength(1);
    expect(wrapper.findAll("h2").map((el) => el.text())).toContain("Order 2");

    await resize(390);
    expect(id.value).toBe("2");
    expect(wrapper.find("[data-pane='side'] h1").text()).toBe("Order 2");

    await resize(1200);
    expect(id.value).toBe("2");
    expect(wrapper.findAll("h1")).toHaveLength(1);
  });

  it("has no accessibility violations", async () => {
    const { Host } = makeHost("1");
    const wrapper = mountAttached(Host);
    await flushPromises();
    const results = await axe.run(wrapper.element as Element, axeOptions); // reason: the mounted root
    expect(results.violations).toEqual([]);
  });

  it("resets openedFromList when itemId clears externally", async () => {
    const wrapper = mountAttached(UiListDetail, {
      props: { itemId: undefined, detailLabel: "Order details" },
      slots: {
        list: ({ open }: { open: (id: string) => void }) => h("button", { type: "button", onClick: () => open("1") }, "Open"),
        detail: ({ close }: { close: () => void }) => h("button", { type: "button", "data-close": "", onClick: close }, "Close"),
      },
    });
    await flushPromises();
    await wrapper.get("button").trigger("click");
    await setProps(wrapper, { itemId: "1" });
    await flushPromises();
    await setProps(wrapper, { itemId: undefined });
    await flushPromises();
    await setProps(wrapper, { itemId: "2" });
    await flushPromises();
    await wrapper.get("[data-close]").trigger("click");
    expect(wrapper.emitted("close")).toEqual([[{ back: false }]]);
  });
});
