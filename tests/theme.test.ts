import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, nextTick, provide, ref } from "vue";

import {
  applyTheme,
  DEFAULT_THEME_KEY,
  readThemePreference,
  resolveTheme,
  themeInitScript,
  uiThemeConfigKey,
  UiThemeSwitch,
  useTheme,
  writeThemePreference,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

type Listener = (event: { matches: boolean }) => void;
let dark = false;
let listeners: Listener[] = [];

beforeEach(() => {
  dark = false;
  listeners = [];
  localStorage.clear();
  document.documentElement.removeAttribute("data-theme");
  document.documentElement.style.colorScheme = "";
  vi.stubGlobal("matchMedia", () => ({
    get matches() {
      return dark;
    },
    addEventListener: (_type: string, listener: Listener) => listeners.push(listener),
    removeEventListener: (_type: string, listener: Listener) => {
      listeners = listeners.filter((item) => item !== listener);
    },
  }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("theme logic", () => {
  it("resolves system by the OS and the others by themselves", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });

  it("reads only valid values and survives blocked storage", () => {
    expect(readThemePreference("k")).toBeUndefined();
    localStorage.setItem("k", "purple");
    expect(readThemePreference("k")).toBeUndefined();
    writeThemePreference("dark", "k");
    expect(readThemePreference("k")).toBe("dark");
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(readThemePreference("k", broken)).toBeUndefined();
    expect(() => writeThemePreference("dark", "k", broken)).not.toThrow();
  });

  it("applies data-theme and color-scheme", () => {
    const root = document.createElement("div");
    expect(applyTheme("dark", root)).toBe("dark");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    applyTheme("system", root, true);
    expect(root.getAttribute("data-theme")).toBe("dark");
  });
});

describe("themeInitScript", () => {
  const run = (key?: string): void => {
    new Function(themeInitScript(key))();
  };

  it("applies the stored preference before anything renders", () => {
    localStorage.setItem(DEFAULT_THEME_KEY, "dark");
    run();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
  });

  it("follows the OS when nothing or system is stored, and honours a custom key", () => {
    dark = true;
    run();
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    localStorage.setItem("my.key", "light");
    run("my.key");
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    localStorage.setItem("my.key", "system");
    run("my.key");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("never throws, even when storage and matchMedia fail", () => {
    vi.stubGlobal("matchMedia", () => {
      throw new Error("no");
    });
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(() => run()).not.toThrow();
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    vi.restoreAllMocks();
  });

  it("escapes the key into the script", () => {
    const script = themeInitScript('a"</script><b');
    expect(script).not.toContain("</script>");
    expect(() => new Function(script)()).not.toThrow();
  });
});

describe("useTheme", () => {
  it("starts from the stored preference, persists a change and cycles", () => {
    localStorage.setItem("t", "dark");
    const theme = useTheme({ storageKey: "t" });
    expect(theme.preference.value).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    theme.cycle();
    expect(theme.preference.value).toBe("system");
    expect(localStorage.getItem("t")).toBe("system");
    theme.cycle();
    expect(theme.preference.value).toBe("light");
    theme.cycle();
    expect(theme.preference.value).toBe("dark");
  });

  it("follows system changes while system, and only then", async () => {
    const theme = useTheme({ storageKey: "t2" });
    expect(theme.resolved.value).toBe("light");
    for (const listener of listeners) listener({ matches: true });
    expect(theme.resolved.value).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    theme.setPreference("light");
    for (const listener of listeners) listener({ matches: true });
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  });

  it("calls save on a change and applies load once, ignoring invalid values and failures", async () => {
    const save = vi.fn().mockRejectedValue(new Error("offline"));
    const theme = useTheme({ storageKey: "t3", save, load: () => "dark" });
    await nextTick();
    await Promise.resolve();
    expect(theme.preference.value).toBe("dark");
    theme.setPreference("light");
    expect(save).toHaveBeenCalledWith("light");
    const bad = useTheme({ storageKey: "t4", load: () => Promise.reject(new Error("x")) });
    await Promise.resolve();
    expect(bad.preference.value).toBe("system");
  });
});

describe("UiThemeSwitch", () => {
  it("segmented: is a labelled radio group bound with v-model", async () => {
    const value = ref<"light" | "dark" | "system">("system");
    const wrapper = mountAttached(
      defineComponent({ render: () => h(UiThemeSwitch, { variant: "segmented", modelValue: value.value, "onUpdate:modelValue": (v: typeof value.value) => (value.value = v) }) }),
    );
    expect(wrapper.find("legend").text()).toBe("Theme");
    const radios = wrapper.findAll("input[type=radio]");
    expect(radios.map((radio) => radio.attributes("value"))).toEqual(["light", "dark", "system"]);
    const system = radios[2]?.element;
    expect(system instanceof HTMLInputElement && system.checked).toBe(true);
    await radios[1]?.setValue(true);
    expect(value.value).toBe("dark");
    expect(new Set(radios.map((radio) => radio.attributes("name"))).size).toBe(1);
  });

  it("takes texts from the config and the prop", () => {
    const host = defineComponent({
      setup() {
        provide(uiThemeConfigKey, { text: { dark: "Темна" } });
        return () => h(UiThemeSwitch, { variant: "segmented", modelValue: "light", text: { label: "Вигляд" } });
      },
    });
    const wrapper = mountAttached(host);
    expect(wrapper.find("legend").text()).toBe("Вигляд");
    expect(wrapper.text()).toContain("Темна");
    expect(wrapper.text()).toContain("Light");
  });

  it("has no axe violations", async () => {
    const wrapper = mountAttached(UiThemeSwitch, { props: { modelValue: "dark" } });
    const result = await axe.run(wrapper.element, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
