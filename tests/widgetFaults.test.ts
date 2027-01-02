import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import {
  defineNav,
  issueLink,
  redactSecrets,
  themePanelDefaultValue,
  UiAppShell,
  UiChart,
  UiFileInput,
  UiNav,
  UiNavFooter,
  UiTextField,
  UiUserMenu,
  UiZoomBox,
  watchStoredPanelValue,
  type ChartRow,
  type ChartSpec,
  type ExtensionStorageArea,
  type ThemePanelDefaults,
} from "../src";
import { renderChart } from "../src/chart/core";
import { REVEAL_DELAYS } from "../src/shell/navReveal";
import { clearPanelVars, sanitizeValue } from "../src/theme/themePanelState";
import { cleanup, mountAttached } from "./helpers";

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("fields", () => {
  it("names the file count limit for a folder picker", () => {
    const wrapper = mountAttached(UiFileInput, { props: { label: "Folder", directory: true, maxFiles: 3 } });
    expect(wrapper.text()).toContain("3");
  });

  it.each([null, ""])("counts without a limit when maxlength is %j", (maxlength) => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Notes", counter: true, modelValue: "ab" }, attrs: { maxlength } });
    expect(wrapper.get(".ui-field__count [aria-hidden]").text()).toBe("2");
  });

  it.each([null, ""])("does not float the label for the placeholder %j", (placeholder) => {
    const wrapper = mountAttached(UiTextField, { props: { label: "Name", variant: "filled" }, attrs: { placeholder } });
    expect(wrapper.classes()).not.toContain("ui-field--floated");
  });
});

const groups = defineNav([{ id: "g", label: "Work", items: [{ id: "a", label: "Alpha", to: "/a" }] }]);

function shell(props: () => Record<string, unknown>) {
  return mountAttached(
    defineComponent({
      render: () =>
        h(UiAppShell, { title: "T", path: "/a", ...props() }, {
          brand: () => h("span", "Brand"),
          nav: ({ collapsed }: { collapsed: boolean }) => h(UiNav, { groups, url: "/a", label: "Main", collapsed }),
          user: ({ placement }: { placement: "bar" | "menu" }) => h(UiUserMenu, { name: "Alex", placement }),
          default: () => h("p", "Content"),
        }),
    }),
  );
}

describe("shell", () => {
  it("lets Escape through the menu foot while the mode chooser is closed", async () => {
    const heard = vi.fn();
    const wrapper = mountAttached(UiNavFooter, { props: { mode: "full" } });
    document.addEventListener("keydown", heard);
    await wrapper.get("[data-testid=nav-mode]").trigger("keydown", { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
    await wrapper.get("[data-testid=nav-mode]").trigger("click");
    await wrapper.get("[data-testid=nav-mode]").trigger("keydown", { key: "Escape" });
    expect(heard).toHaveBeenCalledTimes(1);
    document.removeEventListener("keydown", heard);
  });

  it("keeps the user block in the bar on a tablet with userPlacement=menu", () => {
    vi.stubGlobal("matchMedia", (query: string) => {
      const max = /max-width:\s*([\d.]+)px/.exec(query)?.[1];
      return { matches: max !== undefined && 800 <= Number(max), addEventListener() {}, removeEventListener() {} };
    });
    const wrapper = shell(() => ({ userPlacement: "menu" }));
    expect(wrapper.get(".ui-shell").classes()).toContain("ui-shell--tablet");
    expect(wrapper.find(".ui-shell__tools .ui-usermenu").exists()).toBe(true);
    expect(wrapper.find(".ui-shell__rail-foot .ui-usermenu").exists()).toBe(false);
  });

  it("drops a pending hover widening when the page changes", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const path = ref("/a");
    const wrapper = shell(() => ({ menu: "hover", path: path.value }));
    wrapper.get(".ui-shell__rail").element.dispatchEvent(Object.assign(new Event("pointerenter"), { pointerType: "mouse" }));
    path.value = "/b";
    await nextTick();
    await vi.advanceTimersByTimeAsync(REVEAL_DELAYS.open);
    expect(wrapper.get(".ui-shell").classes()).not.toContain("ui-shell--peek");
  });

  it("draws no empty preferences section with one language and no theme switch", () => {
    const wrapper = mountAttached(UiUserMenu, { props: { name: "Alex", themeSwitch: false, locales: [{ code: "en", label: "English" }] } });
    expect(wrapper.find(".ui-usermenu__prefs").exists()).toBe(false);
  });
});

const spec: ChartSpec = {
  kind: "line",
  title: "Queue",
  x: { field: "at", label: "Time", type: "time" },
  y: { field: "jobs", label: "Jobs" },
  series: "queue",
};

const days = (queue: string, from: number, to: number): ChartRow[] =>
  Array.from({ length: to - from + 1 }, (_, n) => ({ at: `2026-11-0${String(from + n)}`, queue, jobs: from + n }));

async function chart(rows: ChartRow[]) {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(600);
  const wrapper = mountAttached(UiChart, { props: { spec, rows } });
  await nextTick();
  await nextTick();
  return wrapper;
}

/** Drag across the plot from one client x to another: a zoom to that range. */
async function dragZoom(wrapper: Awaited<ReturnType<typeof chart>>, from: number, to: number): Promise<void> {
  const area = wrapper.get('[data-testid="chart-area"]');
  Object.assign(area.element, { setPointerCapture: () => undefined });
  await area.trigger("pointerdown", { button: 0, pointerId: 1, pointerType: "mouse", clientX: from });
  await area.trigger("pointermove", { pointerId: 1, pointerType: "mouse", clientX: to });
  await area.trigger("pointerup", { pointerId: 1 });
  await nextTick();
}

describe("chart", () => {
  it.each([
    ["ten minutes", "2026-11-01T10:10:00Z", /<text [^>]*>2026-11-01 10:0[1-9]<\/text>/u],
    ["thirty seconds", "2026-11-01T10:00:30Z", /<text [^>]*>2026-11-01 10:00:\d\d<\/text>/u],
  ])("puts time ticks on a span of %s", (_name, end, label) => {
    const result = renderChart(spec, [
      { at: "2026-11-01T10:00:00Z", queue: "a", jobs: 1 },
      { at: end, queue: "a", jobs: 2 },
    ]);
    expect(result.svg).toMatch(label);
  });

  it("zooming out wider than the data shows the whole range", async () => {
    const wrapper = await chart(days("main", 1, 8));
    const area = wrapper.get('[data-testid="chart-area"]');
    await dragZoom(wrapper, 100, 450);
    await area.trigger("keydown", { key: "Home" });
    await area.trigger("keydown", { key: "-" });
    await nextTick();
    expect(wrapper.get('[data-testid="chart-zoom-out"]').attributes("aria-disabled")).toBe("true");
  });

  it("arrows leave a series that is zoomed out of view", async () => {
    const wrapper = await chart([...days("early", 1, 2), ...days("late", 1, 8)]);
    const area = wrapper.get('[data-testid="chart-area"]');
    const readout = () => wrapper.get('[data-testid="chart-readout"]').text();
    await area.trigger("keydown", { key: "Home" });
    await dragZoom(wrapper, 350, 550);
    await area.trigger("keydown", { key: "ArrowRight" });
    expect(readout()).toContain("late");
  });
});

describe("zoom box", () => {
  it("double click zooms when the minimum is 2 or more", async () => {
    const wrapper = mountAttached(UiZoomBox, { props: { min: 2 } });
    const level = () => wrapper.get("[data-testid=zoom-level]").text();
    expect(level()).toBe("200 %");
    await wrapper.get("[data-testid=zoom-box]").trigger("dblclick");
    expect(level()).toBe("400 %");
  });
});

const defaults: ThemePanelDefaults = { preset: "light", accent: "" };

describe("theme", () => {
  afterEach(() => {
    clearPanelVars(document.documentElement);
    document.documentElement.removeAttribute("data-theme");
    document.documentElement.style.colorScheme = "";
  });

  it("checks the foreground against the preset paper once the background is dropped", () => {
    const value = themePanelDefaultValue(defaults);
    const cleaned = sanitizeValue({ ...value, light: { ...value.light, background: "#1a1a1a", foreground: "#ffffff" } }, defaults);
    expect(cleaned.light.background).toBe("");
    expect(cleaned.light.foreground).toBe("");
  });

  it("paints nothing from extension storage once the watcher is stopped", async () => {
    const stored = { ...themePanelDefaultValue(defaults), mode: "dark" as const };
    const area: ExtensionStorageArea = {
      get: async (key) => Promise.resolve({ [key]: stored }),
      set: async () => Promise.resolve(),
      remove: async () => Promise.resolve(),
    };
    const stop = watchStoredPanelValue("faults.panel", defaults, { extensionStorage: area });
    stop();
    await flushPromises();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem("faults.panel")).toBeNull();
  });
});

describe("problem report", () => {
  it("redacts lowercase basic credentials and keeps plain words", () => {
    expect(redactSecrets("authorization: basic dXNlcjpwYXNz")).not.toContain("dXNlcjpwYXNz");
    expect(redactSecrets("only basic functionality")).toBe("only basic functionality");
  });

  it("never cuts a surrogate pair in two", () => {
    const body = "😀".repeat(1000);
    for (let max = 400; max < 420; max += 1) {
      const { url, cut } = issueLink("https://example.invalid/new", { title: "t", body }, max);
      expect(cut).toBe(true);
      expect(new URL(url).searchParams.get("body")).not.toContain("�");
    }
  });
});
