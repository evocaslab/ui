import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiChipFilter } from "../src";
import { cleanup, mountAttached, runAxe, settleAxe, vuetify } from "./helpers";

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const groups = [
  { id: "web", label: "Web" },
  { id: "ops", label: "Ops" },
];
const items = [
  { id: "vue", label: "Vue", group: "web", detail: "Components." },
  { id: "ts", label: "TypeScript", group: "web", detail: "Strict." },
  { id: "docker", label: "Docker", group: "ops", detail: "Images." },
];

function mountFilter() {
  const model = ref<string | null>(null);
  const host = defineComponent({
    render: () =>
      h(UiChipFilter, {
        label: "Skills",
        groups,
        items,
        modelValue: model.value,
        "onUpdate:modelValue": (value: string | null) => {
          model.value = value;
        },
      }),
  });
  const wrapper = mountAttached(host, { global: { plugins: [vuetify()] } });
  const chips = () => wrapper.findAll(".ui-chip-filter__chip").map((chip) => chip.text());
  const tabs = () => wrapper.findAll("[role=tab]");
  return { wrapper, model, chips, tabs };
}

describe("UiChipFilter", () => {
  it("filters the chips by the tab and keeps All as the first tab", async () => {
    const { chips, tabs } = mountFilter();
    expect(tabs().map((tab) => tab.text())).toEqual(["All", "Web", "Ops"]);
    expect(chips()).toEqual(["Vue", "TypeScript", "Docker"]);
    await tabs()[2]?.trigger("click");
    expect(chips()).toEqual(["Docker"]);
    expect(tabs()[2]?.attributes("aria-selected")).toBe("true");
    expect(tabs()[0]?.attributes("tabindex")).toBe("-1");
  });

  it("moves between the tabs with the arrow, Home and End keys and wraps", async () => {
    const { tabs, chips } = mountFilter();
    const press = async (index: number, key: string) => {
      await tabs()[index]?.trigger("keydown", { key });
    };
    await press(0, "ArrowRight");
    expect(chips()).toEqual(["Vue", "TypeScript"]);
    await press(1, "End");
    expect(chips()).toEqual(["Docker"]);
    await press(2, "ArrowRight");
    expect(tabs()[0]?.attributes("aria-selected")).toBe("true");
    await press(0, "ArrowLeft");
    expect(tabs()[2]?.attributes("aria-selected")).toBe("true");
    await press(2, "Home");
    expect(tabs()[0]?.attributes("aria-selected")).toBe("true");
  });

  it("shows the detail of a pressed chip in a polite line and clears it on a second press", async () => {
    const { wrapper, model } = mountFilter();
    const live = wrapper.get(".ui-chip-filter__detail");
    expect(live.attributes("aria-live")).toBe("polite");
    const vue = wrapper.findAll(".ui-chip-filter__chip")[0];
    await vue?.trigger("click");
    expect(model.value).toBe("vue");
    expect(vue?.attributes("aria-pressed")).toBe("true");
    expect(live.text()).toBe("Components.");
    await vue?.trigger("click");
    expect(model.value).toBeNull();
    expect(live.text()).toBe("");
  });

  it("drops a selection that the new tab no longer shows", async () => {
    const { wrapper, model, tabs } = mountFilter();
    await wrapper.findAll(".ui-chip-filter__chip")[0]?.trigger("click");
    await tabs()[2]?.trigger("click");
    await nextTick();
    expect(model.value).toBeNull();
  });

  it("passes axe and sets 44 px targets", async () => {
    const { wrapper } = mountFilter();
    await wrapper.findAll(".ui-chip-filter__chip")[0]?.trigger("click");
    expect((await runAxe(wrapper.element)).violations).toEqual([]);
    expect(readFileSync(resolve(process.cwd(), "src/chipFilter.css"), "utf8")).toContain("min-height: 44px");
  });
});
