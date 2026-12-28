import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiStaleTabNotice, uiShellConfigKey } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

/** The notice inside a host whose `stale` flag the test flips (the wrapper's `setProps` is untyped for `mount`). */
function mountNotice(initial: boolean, texts: Record<string, string> = {}) {
  const stale = ref(initial);
  const host = defineComponent({ setup: () => () => h(UiStaleTabNotice, { stale: stale.value, ...texts }) });
  const wrapper = mountAttached(host, { global: { plugins: [vuetify()] } });
  const flip = async (value: boolean) => {
    stale.value = value;
    await nextTick();
  };
  return { wrapper, flip };
}

describe("UiStaleTabNotice", () => {
  it("is hidden while not stale, but keeps its status region", () => {
    const { wrapper } = mountNotice(false);
    expect(wrapper.find("[role=status]").exists()).toBe(true);
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("shows the message and a Refresh button when stale", () => {
    const { wrapper } = mountNotice(true);
    expect(wrapper.text()).toContain("out of date");
    expect(wrapper.findAll("button").map((b) => b.text())).toEqual(["Refresh", "Dismiss"]);
  });

  it("takes its texts from props", () => {
    const { wrapper } = mountNotice(true, { message: "Old", refreshLabel: "Reload", dismissLabel: "Later" });
    expect(wrapper.text()).toContain("Old");
    expect(wrapper.findAll("button").map((b) => b.text())).toEqual(["Reload", "Later"]);
  });

  it("takes its default texts from the shell texts", () => {
    const wrapper = mountAttached(UiStaleTabNotice, {
      props: { stale: true },
      global: {
        plugins: [vuetify()],
        provide: { [uiShellConfigKey as symbol]: { text: { staleTabMessage: "Стара вкладка", refresh: "Оновити", bannerDismiss: "Пізніше" } } },
      },
    });
    expect(wrapper.text()).toContain("Стара вкладка");
    expect(wrapper.findAll("button").map((b) => b.text())).toEqual(["Оновити", "Пізніше"]);
  });

  it("moves focus on to the next control when Dismiss removes the notice", async () => {
    const host = defineComponent({
      setup: () => () => h("div", [h(UiStaleTabNotice, { stale: true }), h("button", { id: "after", type: "button" }, "After")]),
    });
    const wrapper = mountAttached(host, { global: { plugins: [vuetify()] } });
    const dismiss = wrapper.findAll("button")[1]!.element as HTMLButtonElement;
    dismiss.focus();
    dismiss.click();
    await nextTick();
    expect(document.activeElement?.id).toBe("after");
  });

  it("emits refresh and dismiss", async () => {
    const wrapper = mountAttached(UiStaleTabNotice, { props: { stale: true }, global: { plugins: [vuetify()] } });
    const [refresh, dismiss] = wrapper.findAll("button");
    await refresh?.trigger("click");
    expect(wrapper.emitted("refresh")).toHaveLength(1);
    await dismiss?.trigger("click");
    expect(wrapper.emitted("dismiss")).toHaveLength(1);
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("shows again after a new stale cycle, not before", async () => {
    const { wrapper, flip } = mountNotice(true);
    await wrapper.findAll("button")[1]?.trigger("click");
    await flip(true);
    expect(wrapper.find("button").exists()).toBe(false);
    await flip(false);
    await flip(true);
    expect(wrapper.find("button").exists()).toBe(true);
  });

  it("has native buttons in the tab order (Enter and Space activate them)", () => {
    const { wrapper } = mountNotice(true);
    const button = wrapper.get("button").element as HTMLButtonElement;
    button.focus();
    expect(document.activeElement).toBe(button);
    expect(button.tabIndex).toBe(0);
    expect(button.type).toBe("button");
  });

  it("has no axe violations, hidden or shown", async () => {
    const { wrapper, flip } = mountNotice(false);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await flip(true);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiStaleTabNotice that cannot refresh", () => {
  it("offers Dismiss only", () => {
    const wrapper = mountAttached(UiStaleTabNotice, { props: { stale: true, refreshable: false } });
    expect(wrapper.findAll("button")).toHaveLength(1);
  });
});
