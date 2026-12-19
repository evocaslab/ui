import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { h, nextTick, ref } from "vue";

import { activityText, UiActivityLog, UiStatusBar } from "../src";
import type { ActivityEntry, StatusBarItem } from "../src";
import { UiCopyButton, UiLoadSection } from "../src/activity";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "clipboard");
});

const T0 = Date.UTC(2026, 10, 29, 14, 5, 9);
const ENTRIES: ActivityEntry[] = [
  { id: "a", time: T0, level: "info", message: "Connecting" },
  { id: "b", time: T0 + 1000, level: "success", message: "Connected", source: "Login" },
  { id: "c", time: T0 + 2000, level: "warning", message: "Slow reply" },
  { id: "d", time: T0 + 3000, level: "error", message: "Upload failed", source: "Transfer", detail: "FLOOD_WAIT_X 42" },
  { id: "e", time: T0 + 4000, level: "error", message: "Old failure", dismissed: true },
];

const mountLog = (props: Record<string, unknown> = {}) => mountAttached(UiActivityLog, { props: { entries: ENTRIES, locale: "en-GB", ...props } });
const messages = (w: ReturnType<typeof mountLog>): string[] => w.findAll(".ui-activity__message").map((m) => m.text());

it("expands and copies inline error details without retrying the load", async () => {
  const writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  const detail = "Request 42\nHTTP 503";
  const w = mountAttached(UiLoadSection, {
    props: { pending: false, label: "Inbox", error: "Could not load messages" },
    slots: {
      hint: () => h("details", [
        h("summary", "Technical details"),
        h("pre", detail),
        h(UiCopyButton, { value: detail, label: "technical details", text: "Copy", showError: true }),
      ]),
    },
  });
  expect(w.attributes("role")).toBe("alert");
  expect(w.get("p").text()).toBe("Could not load messages");
  expect(w.get("details").attributes("open")).toBeUndefined();
  await w.get("summary").trigger("click");
  expect(w.get("details").attributes("open")).toBeDefined();
  expect(w.get("pre").text()).toBe(detail);
  await w.get("details button").trigger("click");
  expect(writeText).toHaveBeenCalledWith(detail);
  expect(w.emitted("retry")).toBeUndefined();
  expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
});

describe("UiActivityLog", () => {
  it("lists the entries newest first in an ordered list, sorted by time", () => {
    const shuffled = [ENTRIES[2], ENTRIES[0], ENTRIES[1]].filter((entry) => entry !== undefined);
    const w = mountLog({ entries: shuffled });
    expect(w.find("ol").exists()).toBe(true);
    expect(messages(w)).toEqual(["Slow reply", "Connected", "Connecting"]);
  });

  it("shows the level as a word with a decorative icon, a <time datetime> and the source", () => {
    const w = mountLog();
    const item = w.get("[data-level=error]");
    expect(item.get(".ui-activity__level").text()).toBe("Error");
    expect(item.get(".ui-activity__icon").attributes("aria-hidden")).toBe("true");
    expect(item.get("time").attributes("datetime")).toBe(new Date(T0 + 4000).toISOString());
    expect(w.get("[data-level=success] .ui-activity__level").text()).toBe("Success");
    expect(w.get("[data-level=success] .ui-activity__source").text()).toBe("Login");
  });

  it("filters by level with counts in a radio group; info includes success", async () => {
    const w = mountLog();
    expect(w.get("fieldset legend").text()).toBe("Show");
    const radios = w.findAll<HTMLInputElement>("input[type=radio]");
    expect(radios.map((radio) => radio.element.labels?.[0]?.textContent?.trim())).toEqual(["All (5)", "Errors (2)", "Warnings (1)", "Info (2)"]);
    expect(new Set(radios.map((radio) => radio.attributes("name"))).size).toBe(1);
    await radios[1]?.setValue(true);
    expect(messages(w)).toEqual(["Old failure", "Upload failed"]);
    await radios[3]?.setValue(true);
    expect(messages(w)).toEqual(["Connected", "Connecting"]);
  });

  it("shows the detail in a native details disclosure", () => {
    const w = mountLog();
    const details = w.findAll("details");
    expect(details).toHaveLength(1);
    expect(details[0]?.get("summary").text()).toBe("Details");
    expect(details[0]?.get("pre").text()).toBe("FLOOD_WAIT_X 42");
  });

  it("marks an open error and its Dismiss button emits the id", async () => {
    const w = mountLog();
    const open = w.findAll(".ui-activity__item--open");
    expect(open.map((item) => item.get(".ui-activity__message").text())).toEqual(["Upload failed"]);
    const buttons = w.findAll(".ui-activity__dismiss");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]?.attributes("aria-label")).toBe("Dismiss: Upload failed");
    await buttons[0]?.trigger("click");
    expect(w.emitted("dismiss")).toEqual([["d"]]);
  });

  it("offers Dismiss all errors only while an error is open", async () => {
    const w = mountLog();
    const button = w.findAll("button").find((b) => b.text() === "Dismiss all errors");
    await button?.trigger("click");
    expect(w.emitted("dismissAll")).toHaveLength(1);
    const closed = mountLog({ entries: ENTRIES.filter((entry) => entry.id !== "d") });
    expect(closed.findAll("button").some((b) => b.text() === "Dismiss all errors")).toBe(false);
  });

  it("offers Clear only when clearable", async () => {
    expect(mountLog().findAll("button").some((b) => b.text() === "Clear")).toBe(false);
    const w = mountLog({ clearable: true });
    await w.findAll("button").find((b) => b.text() === "Clear")?.trigger("click");
    expect(w.emitted("clear")).toHaveLength(1);
  });

  it("copies the filtered entries as activityText and says so", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const w = mountLog();
    await w.findAll<HTMLInputElement>("input[type=radio]")[2]?.setValue(true);
    await w.findAll("button").find((b) => b.text() === "Copy log")?.trigger("click");
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText).toHaveBeenCalledWith(activityText([ENTRIES[2]].filter((entry) => entry !== undefined), { locale: "en-GB" }));
    await nextTick();
    expect(w.get(".ui-activity__actions [role=status]").text()).toBe("Copied");
  });

  it("shows the empty text and the no-match text", async () => {
    expect(mountLog({ entries: [] }).text()).toContain("Nothing has happened yet.");
    const w = mountLog({ entries: [ENTRIES[0]] });
    await w.findAll<HTMLInputElement>("input[type=radio]")[1]?.setValue(true);
    expect(w.text()).toContain("No entries match the filter.");
    expect(w.find("ol").exists()).toBe(false);
  });

  it("takes translated labels over the defaults", () => {
    const w = mountLog({ labels: { filterAll: "Усі ({n})", levelError: "Помилка" } });
    expect(w.text()).toContain("Усі (5)");
    expect(w.get("[data-level=error] .ui-activity__level").text()).toBe("Помилка");
  });

  it("is a named region, not a live region, and its radios and buttons are reachable", () => {
    const w = mountLog({ clearable: true });
    expect(w.element.tagName).toBe("SECTION");
    expect(w.attributes("aria-label")).toBe("Activity");
    expect(w.find("ol").attributes("aria-live")).toBeUndefined();
    expect(w.find("ol").attributes("role")).toBeUndefined();
    const controls = w.findAll("input, button");
    expect(controls.length).toBeGreaterThan(6);
    for (const control of controls) expect(control.attributes("tabindex")).toBeUndefined();
  });

  it("is axe clean with and without entries", async () => {
    const full = mountLog({ clearable: true });
    expect((await axe.run(full.element as HTMLElement, axeOptions)).violations).toEqual([]);
    const empty = mountLog({ entries: [], clearable: true });
    expect((await axe.run(empty.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps 44 px targets and wraps text in its stylesheet", () => {
    const css = readFileSync(resolve(process.cwd(), "src/activity/activity.css"), "utf8");
    expect(css).toMatch(/\.ui-activity__option \{[^}]*min-height: 44px/u);
    expect(css).toMatch(/\.ui-activity__button, \.ui-activity__dismiss \{[^}]*min-width: 44px; min-height: 44px/u);
    expect(css).toMatch(/\.ui-activity__summary \{[^}]*min-height: 44px/u);
    expect(css).toMatch(/\.ui-activity__detail \{[^}]*white-space: pre-wrap; overflow-wrap: anywhere/u);
  });
});

const ITEMS: StatusBarItem[] = [
  { id: "conn", label: "Connection", value: "Online", tone: "ok" },
  { id: "sync", label: "Sync", value: "Retrying in 5 s", tone: "busy" },
  { id: "disk", label: "Disk", value: "Almost full", tone: "warning" },
  { id: "auth", label: "Login", value: "Failed", tone: "error" },
  { id: "ver", label: "Version", value: "1.2.3" },
];

describe("UiStatusBar", () => {
  it("renders each item as label: value with a decorative icon whose shape differs by tone", () => {
    const w = mountAttached(UiStatusBar, { props: { items: ITEMS } });
    const items = w.findAll(".ui-status-bar__item");
    expect(items.map((item) => item.text())).toEqual(["Connection: Online", "Sync: Retrying in 5 s", "Disk: Almost full", "Login: Failed", "Version: 1.2.3"]);
    expect(items.map((item) => item.attributes("data-tone"))).toEqual(["ok", "busy", "warning", "error", "neutral"]);
    const shapes = items.map((item) => item.get("svg path").attributes("d"));
    expect(new Set(shapes).size).toBe(5);
    for (const item of items) expect(item.get("svg").attributes("aria-hidden")).toBe("true");
  });

  it("keeps a long value whole in its title and text", () => {
    const value = "A very long status value that will not fit on a phone screen at all";
    const w = mountAttached(UiStatusBar, { props: { items: [{ id: "x", label: "Note", value }] } });
    const item = w.get(".ui-status-bar__item");
    expect(item.attributes("title")).toBe(`Note: ${value}`);
    expect(item.get(".ui-status-bar__value").text()).toBe(value);
  });

  it("is a region named by label (default Status)", () => {
    expect(mountAttached(UiStatusBar, { props: { items: ITEMS } }).attributes("aria-label")).toBe("Status");
    const w = mountAttached(UiStatusBar, { props: { items: ITEMS, label: "App status" } });
    expect(w.attributes("role")).toBe("region");
    expect(w.attributes("aria-label")).toBe("App status");
  });

  it("has both live regions before any text and fills them in place", async () => {
    const announcement = ref("");
    const alert = ref("");
    const w = mountAttached({ setup: () => () => h(UiStatusBar, { items: ITEMS, announcement: announcement.value, alert: alert.value }) });
    const status = w.get("[role=status]");
    const alertRegion = w.get("[role=alert]");
    expect(status.text()).toBe("");
    expect(alertRegion.text()).toBe("");
    announcement.value = "Connected";
    alert.value = "Login failed";
    await nextTick();
    expect(w.get("[role=status]").element).toBe(status.element);
    expect(w.get("[role=alert]").element).toBe(alertRegion.element);
    expect(status.text()).toBe("Connected");
    expect(alertRegion.text()).toBe("Login failed");
  });

  it("renders the end slot", () => {
    const w = mountAttached(UiStatusBar, { props: { items: ITEMS }, slots: { end: () => h("button", { type: "button" }, "Activity (2 errors)") } });
    expect(w.get(".ui-status-bar__end button").text()).toBe("Activity (2 errors)");
  });

  it("stops the busy spinner under reduced motion and wraps its rows", () => {
    const css = readFileSync(resolve(process.cwd(), "src/activity/activity.css"), "utf8");
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.ui-status-bar__item--busy \.ui-status-bar__icon \{ animation: none; \}/u);
    expect(css).toMatch(/\.ui-status-bar \{[^}]*flex-wrap: wrap/u);
    // A long label or value wraps instead of being cut, so 200 % text on a phone shows the whole state.
    expect(css).toMatch(/\.ui-status-bar__item \{[^}]*flex-wrap: wrap/u);
    expect(css).toMatch(/\.ui-status-bar__value \{[^}]*overflow-wrap: anywhere/u);
    expect(css).not.toMatch(/text-overflow: ellipsis/u);
    expect(css).not.toMatch(/\.ui-status-bar__label \{[^}]*flex: none/u);
  });

  it("is axe clean", async () => {
    const w = mountAttached(UiStatusBar, {
      props: { items: ITEMS, announcement: "Connected", alert: "Login failed" },
      slots: { end: () => h("button", { type: "button" }, "Activity") },
    });
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
