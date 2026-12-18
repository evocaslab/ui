import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { UiPageHelp, UiShortcutsHelp, createShortcuts } from "../src";
import type { PageHelpDefinition } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const help: PageHelpDefinition = {
  title: "Help: Tasks",
  intro: "Find and finish tasks.",
  sections: [{ heading: "Finding", items: ["Type in the search box."] }],
};

const press = (init: KeyboardEventInit): void => {
  document.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, ...init }));
};

function mountHelp(page: PageHelpDefinition | undefined) {
  const registry = createShortcuts({ mac: false });
  const current = ref(page);
  const wrapper = mountAttached(
    defineComponent({ setup: () => () => h(UiPageHelp, { help: current.value, registry }) }),
    { global: { plugins: [vuetify()] } },
  );
  return { registry, current, wrapper };
}

describe("UiPageHelp", () => {
  it("shows the button only for a page with help, and the button opens the dialog", async () => {
    const { current } = mountHelp(undefined);
    expect(document.querySelector("[data-testid=page-help-button]")).toBeNull();
    current.value = help;
    await nextTick();
    const button = document.querySelector<HTMLButtonElement>("[data-testid=page-help-button]");
    expect(button?.getAttribute("aria-label")).toBe("Help for this page");
    expect(button?.getAttribute("aria-keyshortcuts")).toBe("F1");
    button?.click();
    await flushPromises();
    const dialog = document.querySelector("[data-testid=page-help]");
    expect(dialog?.textContent).toContain("Help: Tasks");
    expect(dialog?.textContent).toContain("Type in the search box.");
  });

  it("opens on F1, is listed in the shortcuts help, and does nothing without help", async () => {
    const { registry, current } = mountHelp(undefined);
    press({ key: "F1" });
    await flushPromises();
    expect(document.querySelector("[data-testid=page-help]")).toBeNull();
    current.value = help;
    await nextTick();
    press({ key: "F1" });
    await flushPromises();
    expect(document.querySelector("[data-testid=page-help]")).not.toBeNull();
    expect(registry.shortcuts.value.map((shortcut) => shortcut.keys)).toContain("f1");
    mountAttached(defineComponent({ setup: () => () => h(UiShortcutsHelp, { modelValue: true, registry }) }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    expect(document.querySelector("[data-testid=shortcuts-help]")?.textContent).toContain("Help for this page");
  });

  it("closes on Esc and passes axe", async () => {
    mountHelp(help);
    press({ key: "F1" });
    await flushPromises();
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
    const content = document.querySelector(".v-overlay__content");
    content?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 400));
    expect(document.querySelector("[data-testid=page-help]")?.closest(".v-overlay")?.classList.contains("v-overlay--active") ?? false).toBe(false);
  });
});
