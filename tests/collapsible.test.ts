// Built-in practice tests: what every consumer gets by upgrading (HQ practices/shared-libraries.md, rule 8;
// practices/collapsibles.md, "Tests that pin it").
import { mount } from "@vue/test-utils";
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineComponent, h, nextTick, ref } from "vue";
import { afterEach, describe, expect, it } from "vitest";

import { UiAccordion, UiCollapsible, useDisclosure } from "../src";

let wrapper: ReturnType<typeof mount> | undefined;

const css = readFileSync(resolve(process.cwd(), "src/collapsible.css"), "utf8");
// A mounted fragment is not a page: the page-level landmark rule does not apply to it.
const axeOptions = { rules: { region: { enabled: false } } };

afterEach(() => {
  wrapper?.unmount();
  wrapper = undefined;
  document.body.innerHTML = "";
});

function mountIn(component: object, options: Record<string, unknown> = {}) {
  const host = document.createElement("div");
  document.body.append(host);
  wrapper = mount(component, { attachTo: host, ...options });
  return wrapper;
}

function section(props: Record<string, unknown> = {}) {
  return mountIn(UiCollapsible, {
    props,
    slots: { title: "Filters", default: '<label>Name <input name="q" /></label>' },
  });
}

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  };
}

describe("UiCollapsible", () => {
  it("has no accessibility violations (axe), closed and open", async () => {
    const w = section({ headingLevel: 3 });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    await w.get("button").trigger("click");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("is a real button whose aria-expanded flips and aria-controls names the region", async () => {
    const w = section();
    const button = w.get("button");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("aria-expanded")).toBe("false");
    const region = w.get("[role=group]");
    expect(button.attributes("aria-controls")).toBe(region.attributes("id"));
    expect(region.attributes("aria-labelledby")).toBe(button.attributes("id"));
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
  });

  it("keeps a collapsed region inert and its form field mounted", async () => {
    const w = section();
    const region = w.get("[role=group]");
    expect(region.element.hasAttribute("inert")).toBe(true);
    const input = w.get("input");
    await input.setValue("typed");
    await w.get("button").trigger("click");
    expect(region.element.hasAttribute("inert")).toBe(false);
    await w.get("button").trigger("click");
    expect((w.get("input").element as HTMLInputElement).value).toBe("typed");
  });

  it("mounts the body only when open in lazy mode", async () => {
    const w = section({ lazy: true });
    expect(w.find("input").exists()).toBe(false);
    await w.get("button").trigger("click");
    expect(w.find("input").exists()).toBe(true);
  });

  it("puts the button inside the heading and nothing else", () => {
    const w = section({ headingLevel: 3 });
    const heading = w.get("h3");
    expect(heading.element.children).toHaveLength(1);
    expect(heading.element.firstElementChild?.tagName).toBe("BUTTON");
  });

  it("toggles from the keyboard-activated click and keeps focus on the button", async () => {
    const w = section();
    const button = w.get("button");
    (button.element as HTMLButtonElement).focus();
    await button.trigger("click");
    expect(document.activeElement).toBe(button.element);
  });

  it("reveal opens it and a later reveal=false does not close what the user opened", async () => {
    const w = section();
    await w.setProps({ reveal: true });
    expect(w.get("button").attributes("aria-expanded")).toBe("true");
    await w.setProps({ reveal: false });
    expect(w.get("button").attributes("aria-expanded")).toBe("true");
  });

  it("mirrors the open state through v-model", async () => {
    const w = section({ modelValue: false });
    await w.get("button").trigger("click");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([true]);
    await w.setProps({ modelValue: true });
    await w.setProps({ modelValue: false });
    expect(w.get("button").attributes("aria-expanded")).toBe("false");
  });

  it("ships the single prefers-reduced-motion rule", () => {
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(css).toContain("transition-duration: 0.01ms !important");
  });

  it("makes the trigger at least 44 px high", () => {
    expect(css).toMatch(/min-height: 44px/);
    expect(css).toMatch(/\.ui-collapsible__trigger:focus-visible/);
  });

  it("outranks an app's global `button:not(.v-btn)` rules (0,1,1): two classes at rest, three for hover and active", () => {
    expect(css).toMatch(/^\.ui-collapsible \.ui-collapsible__trigger \{[^}]*color: inherit/m);
    expect(css).toMatch(/^\.ui-collapsible \.ui-collapsible__trigger:hover \{/m);
    expect(css).toMatch(/^\.ui-collapsible \.ui-collapsible__head \.ui-collapsible__trigger:active \{ transform: none/m);
    expect(css).not.toMatch(/^\.ui-collapsible__trigger[ ,{:]/m);
  });
});

describe("UiAccordion", () => {
  it("keeps one section open at a time", async () => {
    const App = defineComponent({
      setup() {
        const current = ref<string | null>("a");
        return () =>
          h(UiAccordion, { modelValue: current.value, "onUpdate:modelValue": (v: string | null) => (current.value = v) }, () => [
            h(UiCollapsible, { name: "a" }, { title: () => "A", default: () => "one" }),
            h(UiCollapsible, { name: "b" }, { title: () => "B", default: () => "two" }),
          ]);
      },
    });
    const w = mountIn(App);
    const [a, b] = w.findAll("button");
    expect(a?.attributes("aria-expanded")).toBe("true");
    await b?.trigger("click");
    await nextTick();
    expect(a?.attributes("aria-expanded")).toBe("false");
    expect(b?.attributes("aria-expanded")).toBe("true");
    await b?.trigger("click");
    expect(b?.attributes("aria-expanded")).toBe("false");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("useDisclosure", () => {
  function run(options: Parameters<typeof useDisclosure>[0]) {
    let result: ReturnType<typeof useDisclosure> | undefined;
    mountIn(
      defineComponent({
        setup() {
          result = useDisclosure(options);
          return () => h("div");
        },
      }),
    );
    if (result === undefined) throw new Error("setup did not run");
    return result;
  }

  it("remembers a user toggle and restores it after a remount", () => {
    const storage = memoryStorage();
    run({ persistKey: "app.screen.help", storage }).toggle();
    expect(storage.data.get("disclosure.v1.app.screen.help")).toBe("1");
    wrapper?.unmount();
    expect(run({ persistKey: "app.screen.help", storage }).open.value).toBe(true);
  });

  it("does not remember reveal()", () => {
    const storage = memoryStorage();
    const d = run({ persistKey: "k", storage });
    d.reveal();
    expect(d.open.value).toBe(true);
    expect(storage.data.size).toBe(0);
  });

  it("falls back to the default on a garbage value", () => {
    const storage = memoryStorage({ "disclosure.v1.k": "banana" });
    expect(run({ persistKey: "k", storage, defaultOpen: true }).open.value).toBe(true);
  });

  it("survives a storage that throws", () => {
    const storage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem: () => {
        throw new Error("denied");
      },
    };
    const d = run({ persistKey: "k", storage });
    expect(d.open.value).toBe(false);
    d.toggle();
    expect(d.open.value).toBe(true);
  });
});

describe("variants, storage prefix and rail mode", () => {
  it("marks the variant class and keeps the 44 px trigger for each", () => {
    for (const variant of ["plain", "card", "link"] as const) {
      const view = mountIn(UiCollapsible, { props: { variant }, slots: { title: "T", default: "B" } });
      expect(view.get(".ui-collapsible").classes()).toContain(`ui-collapsible--${variant}`);
      view.unmount();
    }
    expect(css).toMatch(/\.ui-collapsible \.ui-collapsible__trigger \{[^}]*min-height: 44px/);
    expect(css).toMatch(/ui-collapsible--link > \.ui-collapsible__head \.ui-collapsible__trigger \{[^}]*width: auto/);
  });

  it("an axe pass on the card variant", async () => {
    const view = mountIn(UiCollapsible, { props: { variant: "card", headingLevel: 3 }, slots: { title: "Title", default: "Body" } });
    const result = await axe.run(view.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("reads and writes under a custom storage prefix, so an app keeps its saved choices", () => {
    const store = new Map<string, string>([["hq.disclosure.v1.help", "1"]]);
    const storage = { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    const disclosure = useDisclosure({ persistKey: "help", storagePrefix: "hq.disclosure.v1.", storage });
    expect(disclosure.open.value).toBe(true);
    disclosure.toggle();
    expect(store.get("hq.disclosure.v1.help")).toBe("0");
  });
});
