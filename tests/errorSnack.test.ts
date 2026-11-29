import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { h, nextTick, ref } from "vue";

import { UiErrorSnack } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const mount = (message: string) => mountAttached(UiErrorSnack, { props: { modelValue: message }, global: { plugins: [vuetify()] } });

describe("UiErrorSnack", () => {
  it("is an alert with the message, stays past any timeout, and is axe clean", async () => {
    vi.useFakeTimers();
    const w = mount("Boom");
    expect(w.attributes("role")).toBe("alert");
    expect(w.text()).toContain("Boom");
    await vi.advanceTimersByTimeAsync(10_000);
    expect(w.text()).toContain("Boom");
    vi.useRealTimers();
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is absent for an empty message and clears it from the Close button", async () => {
    expect(mount("").find(".ui-snack").exists()).toBe(false);
    const w = mount("Boom");
    await w.find("button").trigger("click");
    await nextTick();
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });

  it("keeps its alert region in the page while empty, and the message lands inside it", async () => {
    const message = ref("");
    const w = mountAttached({ setup: () => () => h(UiErrorSnack, { modelValue: message.value }) }, { global: { plugins: [vuetify()] } });
    const region = w.get("[role=alert]");
    expect(region.text()).toBe("");
    expect(region.find(".ui-snack").exists()).toBe(false);
    message.value = "Boom";
    await nextTick();
    expect(w.get("[role=alert]").element).toBe(region.element);
    expect(region.get(".ui-snack").text()).toContain("Boom");
  });

  it("keeps a 44 px close button", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-snack__close \{ min-width: 44px; min-height: 44px/u);
  });
});
