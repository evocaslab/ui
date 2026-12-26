import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { h, nextTick, ref } from "vue";

import { UI_ICONS, UiBanner } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
}

const mount = (props: Record<string, unknown> = {}, slots: Record<string, string> = { default: "Maintenance on Sunday." }) =>
  mountAttached(UiBanner, { props, slots, global: { plugins: [vuetify()] } });

describe("UiBanner", () => {
  it("shows the text, an optional title and the action slot", () => {
    const wrapper = mount({ title: "Heads up" }, { default: "Maintenance on Sunday.", action: "<a href='#x'>Details</a>" });
    expect(wrapper.text()).toContain("Heads up");
    expect(wrapper.text()).toContain("Maintenance on Sunday.");
    expect(wrapper.get("a").text()).toBe("Details");
  });

  it("is a status for info and success and an alert for warning and error", () => {
    expect(mount().get(".ui-banner-region").attributes("role")).toBe("status");
    cleanup();
    expect(mount({ tone: "success" }).get(".ui-banner-region").attributes("role")).toBe("status");
    cleanup();
    expect(mount({ tone: "warning" }).get(".ui-banner-region").attributes("role")).toBe("alert");
    cleanup();
    expect(mount({ tone: "error" }).get(".ui-banner-region").attributes("role")).toBe("alert");
  });

  it("shows a default decorative SVG icon per tone, replaceable with the icon slot", () => {
    const wrapper = mount({ tone: "success" });
    expect(wrapper.get(".ui-banner__icon").attributes("aria-hidden")).toBe("true");
    expect(wrapper.find(".ui-banner__icon svg path[d]").exists()).toBe(true);
    cleanup();
    const custom = mount({}, { default: "Notice", icon: "<span data-testid='custom-icon'>!</span>" });
    expect(custom.find("[data-testid=custom-icon]").exists()).toBe(true);
  });

  it("shows a Retry button when retry is true and emits retry", async () => {
    const wrapper = mount({ tone: "error", retry: true });
    await wrapper.get("[data-testid=banner-retry]").trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
  });

  it("keeps its live region in the page while hidden, and the banner lands inside it", async () => {
    const expires = "2026-12-01T00:00:00Z";
    const now = ref(new Date("2026-12-02T00:00:00Z"));
    const wrapper = mountAttached(
      { setup: () => () => h(UiBanner, { tone: "warning", expires, now: now.value, class: "extra" }, () => "Maintenance on Sunday.") },
      { global: { plugins: [vuetify()] } },
    );
    const region = wrapper.get("[role=alert]");
    expect(region.find(".ui-banner").exists()).toBe(false);
    expect(region.classes()).not.toContain("extra");
    now.value = new Date("2026-11-30T00:00:00Z");
    await nextTick();
    expect(wrapper.get("[role=alert]").element).toBe(region.element);
    expect(region.get(".ui-banner").classes()).toContain("extra");
    expect(region.text()).toContain("Maintenance on Sunday.");
  });

  it.each(["info", "success", "warning", "error"] as const)("draws the decorative icon of the %s tone", (tone) => {
    const icon = mount({ tone }).get(".ui-banner__icon");
    expect(icon.attributes("aria-hidden")).toBe("true");
    expect(icon.get("path").attributes("d")).toBe(UI_ICONS[tone]);
  });

  it("announces success politely, like info", () => {
    expect(mount({ tone: "success" }).get(".ui-banner-region").attributes("role")).toBe("status");
  });

  it("swaps the icon by a meaning or a path, and drops it with none", () => {
    expect(mount({ icon: "security" }).get(".ui-banner__icon path").attributes("d")).toBe(UI_ICONS.security);
    cleanup();
    expect(mount({ icon: "M1 1h2" }).get(".ui-banner__icon path").attributes("d")).toBe("M1 1h2");
    cleanup();
    expect(mount({ icon: "none" }).find(".ui-banner__icon").exists()).toBe(false);
  });

  it("has a retry button only when asked, which emits retry and leaves the banner", async () => {
    expect(mount().find("button").exists()).toBe(false);
    cleanup();
    const wrapper = mount({ tone: "error", retry: true });
    expect(wrapper.get("button").text()).toBe("Try again");
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("retry")).toHaveLength(1);
    expect(wrapper.find(".ui-banner").exists()).toBe(true);
  });

  it("has no Dismiss button unless dismissible", () => {
    expect(mount().find("button").exists()).toBe(false);
  });

  it("dismisses on click, emits dismiss and hides", async () => {
    const wrapper = mount({ dismissible: true });
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("dismiss")).toHaveLength(1);
    expect(wrapper.find(".ui-banner").exists()).toBe(false);
  });

  it("remembers the dismissal under persistKey and stays hidden next time", async () => {
    const storage = memoryStorage();
    const first = mount({ dismissible: true, persistKey: "maint", storage });
    await first.get("button").trigger("click");
    expect(storage.data.get("ui.banner.v1.maint")).toBe("true");
    cleanup();
    expect(mount({ dismissible: true, persistKey: "maint", storage }).find(".ui-banner").exists()).toBe(false);
    cleanup();
    expect(mount({ dismissible: true, persistKey: "maint-2", storage }).find(".ui-banner").exists()).toBe(true);
  });

  it("works when storage throws", async () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const wrapper = mount({ dismissible: true, persistKey: "x", storage: broken });
    expect(wrapper.find(".ui-banner").exists()).toBe(true);
    await wrapper.get("button").trigger("click");
    expect(wrapper.find(".ui-banner").exists()).toBe(false);
  });

  it("hides from the expires moment on", () => {
    const expires = "2026-12-01T00:00:00Z";
    expect(mount({ expires, now: new Date("2026-11-30T23:59:59Z") }).find(".ui-banner").exists()).toBe(true);
    cleanup();
    expect(mount({ expires, now: new Date("2026-12-01T00:00:00Z") }).find(".ui-banner").exists()).toBe(false);
  });

  it("moves focus to the next control when the focused Dismiss button removes the banner", async () => {
    const wrapper = mount({ dismissible: true });
    const after = document.createElement("button");
    after.id = "after-banner";
    document.body.append(after);
    const button = wrapper.get("button").element as HTMLButtonElement;
    button.focus();
    button.click();
    await nextTick();
    expect(wrapper.find(".ui-banner").exists()).toBe(false);
    expect(document.activeElement?.id).toBe("after-banner");
    after.remove();
  });

  it("has no axe violations and a keyboard-reachable Dismiss button", async () => {
    const wrapper = mount({ tone: "warning", title: "Heads up", dismissible: true });
    const button = wrapper.get("button").element as HTMLButtonElement;
    button.focus();
    expect(document.activeElement).toBe(button);
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
