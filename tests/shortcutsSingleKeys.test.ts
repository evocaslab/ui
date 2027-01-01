import axe from "axe-core";
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";

import { ariaKeyshortcuts, createShortcuts, isSingleKey, UiShortcutsHelp } from "../src";
import { axeOptions, cleanup, dialogAxeContext, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

describe("single-key shortcuts (WCAG 2.1.4)", () => {
  function registry() {
    const run = vi.fn();
    const shortcuts = createShortcuts({ mac: false });
    shortcuts.register([
      { id: "help", keys: "?", label: "Help", run },
      { id: "palette", keys: "mod+k", label: "Palette", run },
    ]);
    return { shortcuts, run };
  }

  it("runs single keys by default and stops them when switched off, keeping modified ones", () => {
    const { shortcuts, run } = registry();
    expect(shortcuts.handle(new KeyboardEvent("keydown", { key: "?", shiftKey: true }))).toBe(true);
    shortcuts.singleKeys.value = false;
    expect(shortcuts.handle(new KeyboardEvent("keydown", { key: "?", shiftKey: true }))).toBe(false);
    expect(shortcuts.handle(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))).toBe(true);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it("stays silent in a field, also with single keys on", () => {
    const { shortcuts, run } = registry();
    const input = document.createElement("input");
    document.body.append(input);
    const event = new KeyboardEvent("keydown", { key: "?", shiftKey: true, bubbles: true });
    input.dispatchEvent(event);
    expect(shortcuts.handle(Object.defineProperty(event, "target", { value: input }))).toBe(false);
    expect(run).not.toHaveBeenCalled();
    input.remove();
  });

  it("a symbol binding that names Shift does not run without it", () => {
    const shortcuts = createShortcuts({ mac: false });
    shortcuts.register({ id: "next", keys: "mod+shift+.", label: "Next", run: vi.fn() });
    expect(shortcuts.handle(new KeyboardEvent("keydown", { key: ".", ctrlKey: true }))).toBe(false);
    expect(shortcuts.handle(new KeyboardEvent("keydown", { key: ".", ctrlKey: true, shiftKey: true }))).toBe(true);
  });

  it("tells single keys from modified ones and writes aria-keyshortcuts", () => {
    expect(isSingleKey("?", false)).toBe(true);
    expect(isSingleKey("shift+/", false)).toBe(true);
    expect(isSingleKey("mod+k", false)).toBe(false);
    expect(ariaKeyshortcuts("mod+k", false)).toBe("Control+K");
    expect(ariaKeyshortcuts("mod+k", true)).toBe("Meta+K");
    expect(ariaKeyshortcuts("Ctrl K")).toBe("Control+K");
    expect(ariaKeyshortcuts("alt+n")).toBe("Alt+N");
    expect(ariaKeyshortcuts("+")).toBe("Plus");
    expect(ariaKeyshortcuts("mod++", false)).toBe("Control+Plus");
  });

  it("the help dialog lists keys as kbd and its switch turns single keys off", async () => {
    const { shortcuts } = registry();
    mountAttached(defineComponent({ setup: () => () => h(UiShortcutsHelp, { modelValue: true, registry: shortcuts }) }), { global: { plugins: [vuetify()] } });
    await flushPromises();
    const box = document.body.querySelector<HTMLInputElement>("[data-testid=shortcuts-single-keys]");
    expect(box?.checked).toBe(true);
    expect(document.body.querySelectorAll("[data-testid=shortcuts-help] kbd").length).toBeGreaterThan(0);
    box?.click();
    expect(shortcuts.singleKeys.value).toBe(false);
    expect((await axe.run(dialogAxeContext, axeOptions)).violations).toEqual([]);
  });
});
