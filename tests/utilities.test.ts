import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick, ref } from "vue";
import { flushPromises } from "@vue/test-utils";

import { AUTO_REFRESH_OPTIONS, UiCopyButton, UiRecoveryCodes, UiRefreshButton, UiRelativeTime, copyText, recoveryCodesFile, relativeTime, useAutoRefresh } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

const mount = (component: object, props: Record<string, unknown>) => mountAttached(component, { props, global: { plugins: [vuetify()] } });

function stubClipboard(writeText: (text: string) => Promise<void>) {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("copyText", () => {
  it("writes to the clipboard and reports a refusal as false instead of throwing", async () => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    expect(await copyText("abc")).toBe(true);
    expect(write).toHaveBeenCalledWith("abc");
    stubClipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
    expect(await copyText("abc")).toBe(false);
  });

  it("gives focus back after the textarea fallback, whether the copy worked or threw", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    const button = document.body.appendChild(document.createElement("button"));
    for (const works of [true, false]) {
      // A real browser focuses the textarea when it is selected.
      const execCommand = (): boolean => {
        document.querySelector("textarea")?.focus();
        if (!works) throw new Error("refused");
        return true;
      };
      Object.defineProperty(document, "execCommand", { value: execCommand, configurable: true });
      button.focus();
      expect(await copyText("abc")).toBe(works);
      expect(document.activeElement).toBe(button);
      expect(document.querySelector("textarea")).toBeNull();
    }
    button.remove();
  });
});

describe("UiCopyButton", () => {
  beforeEach(() => stubClipboard(() => Promise.resolve()));

  it("is a named 44 px button, copies on click and announces Copied, then resets", async () => {
    vi.useFakeTimers();
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const wrapper = mount(UiCopyButton, { value: "secret-1", label: "the token" });
    const button = wrapper.get("button");
    expect(button.attributes("aria-label")).toBe("Copy the token");
    expect(button.attributes("type")).toBe("button");
    await button.trigger("click");
    await flushPromises();
    expect(write).toHaveBeenCalledWith("secret-1");
    expect(wrapper.get("[role=status]").text()).toBe("Copied");
    expect(wrapper.emitted("copied")).toHaveLength(1);
    vi.advanceTimersByTime(1600);
    await nextTick();
    expect(wrapper.get("[role=status]").text()).toBe("");
  });

  it("says so when the copy fails", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
    const wrapper = mount(UiCopyButton, { value: "x", label: "id" });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(wrapper.get("[role=status]").text()).toContain("Could not copy");
    expect(wrapper.emitted("failed")).toHaveLength(1);
    expect(wrapper.get("[role=status]").classes()).toEqual(["ui-sr"]);
  });

  it.each([
    ["Copy", "Copy the log"],
    ["the log", "Copy the log"],
    ["Share", "Share: Copy the log"],
  ])("shows %s next to the icon and keeps it in the accessible name", async (text, name) => {
    const wrapper = mount(UiCopyButton, { value: "x", label: "the log", text });
    const button = wrapper.get("button");
    expect(button.text()).toBe(text);
    expect(button.attributes("aria-label")).toBe(name);
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is icon only by default", () => {
    const button = mount(UiCopyButton, { value: "x", label: "id" }).get("button");
    expect(button.text()).toBe("");
    expect(button.classes()).toEqual(["ui-copy"]);
  });

  it.each([
    ["sync", () => "built"],
    ["async", () => Promise.resolve("built")],
  ])("builds the value on click with a %s function", async (_kind, build) => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const value = vi.fn(build);
    const wrapper = mount(UiCopyButton, { value, label: "id" });
    expect(value).not.toHaveBeenCalled();
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(write).toHaveBeenCalledWith("built");
    expect(wrapper.emitted("copied")).toHaveLength(1);
  });

  it.each([
    [
      "throws",
      (): string => {
        throw new Error("no");
      },
    ],
    ["rejects", () => Promise.reject(new Error("no"))],
  ])("counts a value function that %s as a failed copy", async (_kind, value) => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const wrapper = mount(UiCopyButton, { value, label: "id" });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(write).not.toHaveBeenCalled();
    expect(wrapper.emitted("failed")).toHaveLength(1);
  });

  it("ignores a second click while the value is still being built", async () => {
    let finish: (value: string) => void = () => undefined;
    const value = vi.fn(() => new Promise<string>((resolveValue) => (finish = resolveValue)));
    const wrapper = mount(UiCopyButton, { value, label: "id" });
    await wrapper.get("button").trigger("click");
    await wrapper.get("button").trigger("click");
    finish("done");
    await flushPromises();
    expect(value).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("copied")).toHaveLength(1);
  });

  it("with showError keeps the failure text visible until a copy works", async () => {
    vi.useFakeTimers();
    stubClipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
    const wrapper = mount(UiCopyButton, { value: "x", label: "id", showError: true });
    await wrapper.get("button").trigger("click");
    await flushPromises();
    vi.advanceTimersByTime(60_000);
    await nextTick();
    const status = wrapper.get("[role=status]");
    expect(status.classes()).toEqual(["ui-copy-error"]);
    expect(status.text()).toContain("Could not copy");
    vi.useRealTimers();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
    stubClipboard(() => Promise.resolve());
    await wrapper.get("button").trigger("click");
    await flushPromises();
    expect(status.classes()).toEqual(["ui-sr"]);
    expect(status.text()).toBe("Copied");
  });

  it("has no axe violations and the CSS keeps 44 px targets for every button of the group", async () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-copy \{[^}]*min-width: 44px; min-height: 44px/);
    expect(css).toMatch(/\.ui-refresh__select \{[^}]*min-height: 44px/);
    const wrapper = mount(UiCopyButton, { value: "x", label: "id" });
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
});

describe("UiRelativeTime timeZone", () => {
  it("shows the exact time in the chosen zone", () => {
    const at = (timeZone: string) => mount(UiRelativeTime, { value: "2026-11-02T23:30:00Z", locale: "en-GB", timeZone }).get(".ui-tooltip__bubble").text();
    expect(at("UTC")).toContain("23:30:00");
    expect(at("Asia/Tokyo")).toContain("08:30:00");
  });
});

describe("UiRelativeTime tap", () => {
  const touch = async (el: Element): Promise<void> => {
    el.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    await nextTick();
  };
  it("opens on a tap and Enter, closes on a second tap, Escape and a tap outside; the click stays inside", async () => {
    const rowClick = vi.fn();
    const wrapper = mount(UiRelativeTime, { value: "2026-11-02T23:30:00Z", locale: "en-GB", timeZone: "UTC" });
    wrapper.element.parentElement?.addEventListener("click", rowClick);
    const time = wrapper.get("time");
    const bubble = () => wrapper.get(".ui-tooltip__bubble");
    expect(time.attributes("title")).toContain("23:30:00");
    expect(bubble().attributes("role")).toBe("tooltip");
    await touch(time.element);
    expect(bubble().attributes("hidden")).toBeUndefined();
    expect(bubble().text()).toContain("23:30:00");
    await touch(time.element);
    expect(bubble().attributes("hidden")).toBeDefined();
    await time.trigger("keydown", { key: "Enter" });
    expect(bubble().attributes("hidden")).toBeUndefined();
    await time.trigger("keydown", { key: " " });
    expect(bubble().attributes("hidden")).toBeDefined();
    await touch(time.element);
    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await nextTick();
    expect(bubble().attributes("hidden")).toBeDefined();
    await touch(time.element);
    await time.trigger("keydown", { key: "Escape" });
    expect(bubble().attributes("hidden")).toBeDefined();
    expect(rowClick).not.toHaveBeenCalled();
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });
  it("shows a day-only value as the date alone", async () => {
    const wrapper = mount(UiRelativeTime, { value: "2026-11-02", locale: "en-GB" });
    await touch(wrapper.get("time").element);
    expect(wrapper.get(".ui-tooltip__bubble").text()).toBe("2 Nov 2026");
  });
});

describe("relativeTime and UiRelativeTime", () => {
  const now = Date.parse("2026-11-02T12:00:00Z");

  it("picks the largest unit that fits, in the past and the future, in the locale", () => {
    expect(relativeTime("2026-11-02T11:59:50Z", "en", now)).toBe("now");
    expect(relativeTime("2026-11-02T11:55:00Z", "en", now)).toBe("5 minutes ago");
    expect(relativeTime("2026-10-30T12:00:00Z", "en", now)).toBe("3 days ago");
    expect(relativeTime("2026-11-02T14:00:00Z", "en", now)).toBe("in 2 hours");
    expect(relativeTime("2026-11-01T12:00:00Z", "en", now)).toBe("yesterday");
    expect(relativeTime("2026-10-30T12:00:00Z", "uk", now)).toContain("3 дні");
  });

  it("reads a date-time without an offset as UTC, whatever the viewer's zone", () => {
    vi.stubEnv("TZ", "Pacific/Kiritimati");
    try {
      for (const value of ["2026-11-02T11:55:00", "2026-11-02 11:55", "2026-11-02T11:55:00.000"]) {
        expect(relativeTime(value, "en", now), value).toBe("5 minutes ago");
        const wrapper = mount(UiRelativeTime, { value, locale: "en" });
        expect(wrapper.get("time").attributes("datetime")?.startsWith("2026-11-02T11:55:00"), value).toBe(true);
      }
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("renders a focusable <time> whose name has both the relative and the exact time; ageing is live", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const wrapper = mount(UiRelativeTime, { value: "2026-11-02T11:58:00Z", locale: "en" });
    const time = wrapper.get("time");
    expect(time.text()).toBe("2 minutes ago");
    expect(time.attributes("datetime")).toBe("2026-11-02T11:58:00.000Z");
    expect(time.attributes("tabindex")).toBe("0");
    expect(time.attributes("aria-label")).toContain("2 minutes ago, ");
    expect(wrapper.get(".ui-tooltip__bubble").text()).toBeTruthy();
    vi.advanceTimersByTime(180_000);
    await nextTick();
    expect(wrapper.get("time").text()).toBe("5 minutes ago");
    vi.useRealTimers();
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
  });

  it("shows the exact time on keyboard focus and on a tap, hides it on blur and Escape; axe stays clean", async () => {
    const wrapper = mount(UiRelativeTime, { value: "2026-11-02T23:30:00Z", locale: "en-GB", timeZone: "UTC" });
    const time = wrapper.get("time");
    const bubble = () => wrapper.get(".ui-tooltip__bubble");
    expect(bubble().isVisible()).toBe(false);
    expect(bubble().attributes("role")).toBe("tooltip");
    (time.element as HTMLElement).focus();
    await nextTick();
    expect(bubble().attributes("hidden")).toBeUndefined();
    expect(bubble().text()).toContain("23:30:00");
    const escape = new KeyboardEvent("keydown", { key: "Escape", bubbles: true });
    const parentHeard = vi.fn();
    wrapper.element.parentElement?.addEventListener("keydown", parentHeard);
    time.element.dispatchEvent(escape);
    await nextTick();
    expect(bubble().attributes("hidden")).toBeDefined();
    expect(parentHeard).not.toHaveBeenCalled();
    time.element.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(parentHeard).toHaveBeenCalledOnce();
    await time.trigger("click");
    expect(bubble().attributes("hidden")).toBeUndefined();
    const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(result.violations).toEqual([]);
    (time.element as HTMLElement).blur();
    await nextTick();
    expect(bubble().attributes("hidden")).toBeDefined();
    expect(time.attributes("datetime")).toBe("2026-11-02T23:30:00.000Z");
  });

  describe("tap shows the exact time (toggletip)", () => {
    const tip = (wrapper: ReturnType<typeof mount>) => wrapper.get(".ui-tooltip__bubble");
    const make = (props: Record<string, unknown> = {}) => mount(UiRelativeTime, { value: "2026-11-02T23:30:00Z", locale: "en-GB", timeZone: "UTC", ...props });

    it("a tap and Enter open the tip; Escape, a second tap and a tap outside close it", async () => {
      const wrapper = make();
      const time = wrapper.get("time");
      await time.trigger("click");
      expect(tip(wrapper).attributes("hidden")).toBeUndefined();
      expect(tip(wrapper).text()).toContain("23:30:00");
      await time.trigger("click");
      expect(tip(wrapper).attributes("hidden")).toBeDefined();
      await time.trigger("keydown", { key: "Enter" });
      expect(tip(wrapper).attributes("hidden")).toBeUndefined();
      await time.trigger("keydown", { key: "Escape" });
      expect(tip(wrapper).attributes("hidden")).toBeDefined();
      await time.trigger("keydown", { key: " " });
      expect(tip(wrapper).attributes("hidden")).toBeUndefined();
      document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
      await nextTick();
      expect(tip(wrapper).attributes("hidden")).toBeDefined();
    });

    it("a touch (focus, then click) opens it and the second tap closes it", async () => {
      const wrapper = make();
      const time = wrapper.get("time");
      (time.element as HTMLElement).focus();
      await time.trigger("click");
      expect(tip(wrapper).attributes("hidden")).toBeUndefined();
      await time.trigger("click");
      expect(tip(wrapper).attributes("hidden")).toBeDefined();
    });

    it("the tip text follows timeZone and the day-only value", async () => {
      const kyiv = make({ timeZone: "Europe/Kyiv" });
      await kyiv.get("time").trigger("click");
      expect(tip(kyiv).text()).toContain("01:30:00");
      const day = make({ value: "2026-10-12" });
      await day.get("time").trigger("click");
      expect(tip(day).text()).toBe("12 Oct 2026");
    });

    it("a click on the time does not bubble to a clickable row", async () => {
      const rowClick = vi.fn();
      const wrapper = mountAttached({ components: { UiRelativeTime }, template: `<div class="row" @click="onRow"><UiRelativeTime value="2026-11-02T23:30:00Z" /></div>`, methods: { onRow: rowClick } }, { global: { plugins: [vuetify()] } });
      await wrapper.get("time").trigger("click");
      await wrapper.get("time").trigger("keydown", { key: "Enter" });
      expect(rowClick).not.toHaveBeenCalled();
    });

    it("keeps focus, the title fallback, and passes axe while open", async () => {
      const wrapper = make();
      const time = wrapper.get("time");
      expect(time.attributes("title")).toContain("23:30:00");
      (time.element as HTMLElement).focus();
      await time.trigger("click");
      expect(document.activeElement).toBe(time.element);
      expect(time.attributes("title")).toBeUndefined();
      expect(time.attributes("aria-describedby")).toBe(tip(wrapper).attributes("id"));
      const result = await axe.run(wrapper.element as HTMLElement, axeOptions);
      expect(result.violations).toEqual([]);
    });
  });

  it("renders nothing for a value that is not a date", () => {
    expect(mount(UiRelativeTime, { value: "not a date" }).find("time").exists()).toBe(false);
  });

  it("shows a short date past absoluteAfterDays, with the year only for another year", () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const text = (value: string, days?: number): string => mount(UiRelativeTime, { value, locale: "en", absoluteAfterDays: days }).get("time").text();
    expect(text("2026-10-12T10:00:00Z", 7)).toBe("Oct 12");
    expect(text("2026-10-30T12:00:00Z", 7)).toBe("3 days ago");
    expect(text("2026-10-12T10:00:00Z")).toBe("3 weeks ago");
    expect(text("2025-03-05T10:00:00Z", 7)).toBe("Mar 5, 2025");
    vi.useRealTimers();
  });

  it("treats a day-only value as that day in any zone and ages it in whole days", () => {
    vi.useFakeTimers();
    vi.setSystemTime(now);
    const oldWrapper = mount(UiRelativeTime, { value: "2026-10-12", locale: "en", absoluteAfterDays: 7 });
    const old = oldWrapper.get("time");
    expect(old.text()).toBe("Oct 12");
    expect(old.attributes("datetime")).toBe("2026-10-12");
    expect(oldWrapper.get(".ui-tooltip__bubble").text()).toBe("Oct 12, 2026");
    const recentWrapper = mount(UiRelativeTime, { value: "2026-11-01", locale: "en" });
    expect(recentWrapper.get("time").text()).toBe("yesterday");
    expect(recentWrapper.get(".ui-tooltip__bubble").text()).toBe("Nov 1, 2026");
    expect(mount(UiRelativeTime, { value: "2026-11-02", locale: "en" }).get("time").text()).toBe("today");
    vi.useRealTimers();
  });

  it("shows the empty text for an empty or invalid value, nothing without it", () => {
    for (const value of [undefined, null, "", "nope"]) {
      expect(mount(UiRelativeTime, { value, empty: "—" }).text()).toBe("—");
      expect(mount(UiRelativeTime, { value }).text()).toBe("");
    }
  });
});

describe("UiRecoveryCodes", () => {
  const codes = ["aaaa-1111", "bbbb-2222"];

  it("lists the codes, copies them one per line and offers a download", async () => {
    const write = vi.fn(() => Promise.resolve());
    stubClipboard(write);
    const create = vi.fn(() => "blob:x");
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: create, revokeObjectURL: vi.fn() }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const wrapper = mount(UiRecoveryCodes, { codes, title: "Backup codes" });
    expect(wrapper.findAll("li code").map((code) => code.text())).toEqual(codes);
    const [copy, download] = wrapper.findAll("button");
    await copy?.trigger("click");
    await flushPromises();
    expect(write).toHaveBeenCalledWith("aaaa-1111\nbbbb-2222");
    const status = wrapper.get("[role=status]");
    expect(status.text()).toBe("Copied");
    expect(status.classes()).not.toContain("ui-sr");
    expect(status.classes()).not.toContain("ui-codes__status--error");
    await download?.trigger("click");
    expect(create).toHaveBeenCalledTimes(1);
    expect(click).toHaveBeenCalledTimes(1);
    expect(wrapper.emitted("downloaded")).toHaveLength(1);
    click.mockRestore();
  });

  it("shows copy failure visibly on screen and to a screen reader", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    Object.defineProperty(document, "execCommand", { value: () => false, configurable: true });
    const wrapper = mount(UiRecoveryCodes, { codes });
    await wrapper.findAll("button")[0]?.trigger("click");
    await flushPromises();
    const status = wrapper.get("[role=status]");
    expect(status.text()).toContain("Could not copy");
    expect(status.classes()).not.toContain("ui-sr");
    expect(status.classes()).toContain("ui-codes__status--error");
  });

  it("writes the file as a title and one code per line", () => {
    expect(recoveryCodesFile(codes, "T")).toBe("T\n\naaaa-1111\nbbbb-2222\n");
  });

  it("has no axe violations", async () => {
    const wrapper = mount(UiRecoveryCodes, { codes });
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("auto-refresh and UiRefreshButton", () => {
  it("ticks at the chosen interval, remembers the choice, and skips a tick while busy or hidden", () => {
    vi.useFakeTimers();
    const refresh = vi.fn();
    const busy = ref(false);
    const first = useAutoRefresh("page", refresh, { busy: () => busy.value });
    expect(first.seconds.value).toBe(0);
    first.choose(60);
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    busy.value = true;
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    busy.value = false;
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    vi.advanceTimersByTime(60_000);
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(useAutoRefresh("page", refresh).seconds.value).toBe(60);
    expect(useAutoRefresh("other", refresh).seconds.value).toBe(0);
    vi.restoreAllMocks();
  });

  it("refreshes once when a hidden tab becomes visible, only when asked and an interval is chosen", () => {
    const refresh = vi.fn();
    const visibility = vi.spyOn(document, "visibilityState", "get");
    const show = (): void => {
      visibility.mockReturnValue("visible");
      document.dispatchEvent(new Event("visibilitychange"));
    };
    const plain = useAutoRefresh("vis-plain", refresh);
    plain.choose(60);
    show();
    expect(refresh).not.toHaveBeenCalled();
    const busy = ref(false);
    const watched = useAutoRefresh("vis", refresh, { busy: () => busy.value, refreshOnVisible: true });
    show();
    expect(refresh).not.toHaveBeenCalled();
    watched.choose(60);
    visibility.mockReturnValue("hidden");
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).not.toHaveBeenCalled();
    show();
    expect(refresh).toHaveBeenCalledTimes(1);
    busy.value = true;
    show();
    expect(refresh).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it("stores the choice under a custom key", () => {
    useAutoRefresh("x", vi.fn(), { storageKey: "autoRefresh.x" }).choose(600);
    expect(localStorage.getItem("autoRefresh.x")).toBe("600");
    expect(localStorage.getItem("ui.refresh.x.v1")).toBeNull();
    expect(useAutoRefresh("x", vi.fn(), { storageKey: "autoRefresh.x" }).seconds.value).toBe(600);
  });

  it("UiRefreshButton compact shows only the icon and keeps the label as its name", async () => {
    const wrapper = mountAttached(UiRefreshButton, { props: { storageKey: "c", compact: true }, slots: { icon: '<svg data-testid="i" aria-hidden="true" />' }, global: { plugins: [vuetify()] } });
    const button = wrapper.get("button");
    expect(button.attributes("aria-label")).toBe("Refresh");
    expect(button.attributes("title")).toBe("Refresh");
    expect(button.text()).toBe("");
    expect(wrapper.find("[data-testid=i]").exists()).toBe(true);
    const plain = mountAttached(UiRefreshButton, { props: { storageKey: "c" }, slots: { icon: "<svg />" }, global: { plugins: [vuetify()] } });
    expect(plain.get("button").text()).toBe("Refresh");
    expect(plain.get("button").attributes("aria-label")).toBeUndefined();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("UiRefreshButton shows how long ago it was updated, and passes the options through", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse("2026-11-02T12:00:00Z"));
    const wrapper = mount(UiRefreshButton, { storageKey: "u", updatedAt: "2026-11-02T11:55:00Z", storageName: "my.key", refreshOnVisible: true });
    expect(wrapper.get("[data-testid=refresh-updated]").text()).toBe("Updated 5 minutes ago");
    const time = wrapper.get("time[data-testid=refresh-updated]");
    expect(time.attributes("datetime")).toBe("2026-11-02T11:55:00.000Z");
    expect(time.attributes("title")).toContain("2026");
    vi.advanceTimersByTime(300_000);
    await nextTick();
    expect(wrapper.get("[data-testid=refresh-updated]").text()).toBe("Updated 10 minutes ago");
    await wrapper.get("select").setValue("60");
    expect(localStorage.getItem("my.key")).toBe("60");
    expect(mount(UiRefreshButton, { storageKey: "u" }).find("[data-testid=refresh-updated]").exists()).toBe(false);
    vi.useRealTimers();
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("ignores a stored value that is not an option", () => {
    localStorage.setItem("ui.refresh.bad.v1", "7");
    expect(useAutoRefresh("bad", vi.fn()).seconds.value).toBe(0);
  });

  it("emits refresh on click, disables itself while loading and has a labelled native select", async () => {
    const wrapper = mount(UiRefreshButton, { storageKey: "list", loading: false });
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("refresh")).toHaveLength(1);
    expect(wrapper.get("select").findAll("option")).toHaveLength(AUTO_REFRESH_OPTIONS.length);
    await wrapper.get("select").setValue("60");
    expect(localStorage.getItem("ui.refresh.list.v1")).toBe("60");
    const busy = mount(UiRefreshButton, { storageKey: "list", loading: true });
    expect(busy.get("button").attributes("disabled")).toBeDefined();
    expect(busy.get("button").attributes("aria-busy")).toBe("true");
    expect((await axe.run(wrapper.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
