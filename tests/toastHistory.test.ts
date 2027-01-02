import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";

import { UiToastHistory, createToasts } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function filled() {
  const toasts = createToasts();
  toasts.push({ message: "Saved", kind: "success" });
  toasts.push({ message: "Failed", kind: "error" });
  toasts.push({ message: "Failed", kind: "error" });
  return toasts;
}

describe("UiToastHistory", () => {
  it("opens a popover with the records newest first: kind in words, message, time, repeats", async () => {
    const host = mountAttached(UiToastHistory, { props: { toasts: filled() } });
    const button = host.find("button");
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(host.find("ul").exists()).toBe(false);
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(button.attributes("aria-controls")).toBe(host.find("[role=group]").attributes("id"));
    const items = host.findAll("li");
    expect(items).toHaveLength(2);
    expect(items[0]?.text()).toContain("Error:Failed");
    expect(items[0]?.text()).toContain("repeated 2 times");
    expect(items[1]?.text()).toContain("Success:Saved");
    expect(items[1]?.find("time").exists()).toBe(true);
  });

  it("Clear empties the history and the empty text shows", async () => {
    const toasts = filled();
    const host = mountAttached(UiToastHistory, { props: { toasts } });
    await host.find("button").trigger("click");
    await host.find(".ui-toast-history__clear").trigger("click");
    expect(toasts.history).toEqual([]);
    expect(host.text()).toContain("No notifications yet.");
    expect(host.find(".ui-toast-history__clear").attributes("aria-disabled")).toBe("true");
  });

  it("Escape closes the popover and returns focus to the button; a closed one lets Escape through", async () => {
    const host = mountAttached(UiToastHistory, { props: { toasts: filled() } });
    const button = host.find("button");
    const outer = vi.fn();
    document.body.addEventListener("keydown", outer);
    await button.trigger("keydown", { key: "Escape" });
    expect(outer).toHaveBeenCalledTimes(1);
    await button.trigger("click");
    host.find<HTMLButtonElement>(".ui-toast-history__clear").element.focus();
    await host.find(".ui-toast-history__clear").trigger("keydown", { key: "Escape" });
    expect(host.find("[role=group]").exists()).toBe(false);
    expect(document.activeElement).toBe(button.element);
    expect(outer).toHaveBeenCalledTimes(1);
    document.body.removeEventListener("keydown", outer);
  });

  it("uses the shared queue by default", async () => {
    const { useToasts } = await import("../src");
    const host = mountAttached(UiToastHistory);
    useToasts().push({ message: "Shared" });
    await host.find("button").trigger("click");
    expect(host.text()).toContain("Shared");
    useToasts().clearHistory();
    useToasts().clear();
  });

  it("with icon shows a bell only and keeps the button's name", async () => {
    const host = mountAttached(UiToastHistory, { props: { toasts: filled(), icon: true } });
    const button = host.find("button");
    expect(button.find("svg").attributes("aria-hidden")).toBe("true");
    expect(button.text()).toBe("");
    expect(button.attributes("aria-label")).toBe("Notifications");
    expect(button.attributes("title")).toBe("Notifications");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("passes axe closed, open, and empty", async () => {
    vi.useRealTimers();
    const toasts = filled();
    const host = mountAttached(UiToastHistory, { props: { toasts } });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    await host.find("button").trigger("click");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    toasts.clearHistory();
    await nextTick();
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
