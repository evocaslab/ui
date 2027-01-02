import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { nextTick } from "vue";
import axe from "axe-core";

import { UiDateField, uiShellConfigKey } from "../src";
import { addDays, addMonths, clampDay, firstDayOfWeek, isDay, monthWeeks, weekdayNames, weekEnd, weekStart } from "../src/forms/calendar";
import { axeOptions, cleanup, mountAttached } from "./helpers";

describe("calendar day maths", () => {
  it("checks, adds and clamps ISO days", () => {
    expect(isDay("2026-02-28")).toBe(true);
    expect(isDay("2026-02-30")).toBe(false);
    expect(isDay("")).toBe(false);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2024-01-31", 1)).toBe("2024-02-29");
    expect(addMonths("2026-01-15", -12)).toBe("2025-01-15");
    expect(clampDay("2025-12-01", "2026-01-01", "2026-12-31")).toBe("2026-01-01");
    expect(clampDay("2027-01-01", "2026-01-01", "2026-12-31")).toBe("2026-12-31");
    expect(clampDay("2026-05-05", "", undefined)).toBe("2026-05-05");
  });

  it("finds the week's ends and lays out a month for a week start", () => {
    // 2026-09-28 is a Monday.
    expect(weekStart("2026-09-30", 1)).toBe("2026-09-28");
    expect(weekEnd("2026-09-30", 1)).toBe("2026-10-04");
    expect(weekStart("2026-09-30", 0)).toBe("2026-09-27");
    const monday = monthWeeks("2026-09-15", 1);
    // 1 September 2026 is a Tuesday: one empty cell before it when weeks start on Monday, two on Sunday.
    expect(monday[0]?.slice(0, 2)).toEqual([null, "2026-09-01"]);
    expect(monthWeeks("2026-09-15", 0)[0]?.slice(0, 3)).toEqual([null, null, "2026-09-01"]);
    expect(monday.every((week) => week.length === 7)).toBe(true);
    expect(monday.flat().filter((day) => day !== null)).toHaveLength(30);
  });

  it("fills the edges with the adjacent months' days on request", () => {
    const weeks = monthWeeks("2026-09-15", 1, true);
    expect(weeks[0]?.slice(0, 2)).toEqual(["2026-08-31", "2026-09-01"]);
    expect(weeks.at(-1)).toEqual(["2026-09-28", "2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04"]);
    expect(weeks.flat().every((day) => day !== null)).toBe(true);
    expect(monthWeeks("2026-09-15", 0, true)[0]?.slice(0, 3)).toEqual(["2026-08-30", "2026-08-31", "2026-09-01"]);
  });

  it("takes the week start and the names from Intl", () => {
    expect(firstDayOfWeek("en-GB")).toBe(1);
    expect(firstDayOfWeek("en-US")).toBe(0);
    expect(firstDayOfWeek("uk")).toBe(1);
    expect(weekdayNames("en-GB", 1).map((name) => name.long)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect(weekdayNames("en-US", 0)[0]).toEqual({ short: "Sun", long: "Sunday" });
  });
});

describe("UiDateField calendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 8, 15, 12));
  });
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  function open(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const w = mountAttached(UiDateField, { props: { label: "Day", modelValue: "", calendar: true, locale: "en-GB", ...props }, attrs });
    return w;
  }

  function focused(): string | undefined {
    return document.activeElement instanceof HTMLElement ? document.activeElement.dataset.day : undefined;
  }

  async function press(key: string, init: KeyboardEventInit = {}): Promise<void> {
    document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
    await nextTick();
    await nextTick();
  }

  it("is off by default: no button, the native input and its icon as before", () => {
    const w = mountAttached(UiDateField, { props: { label: "Day", modelValue: "" }, attrs: { class: "mine", min: "2026-01-01" } });
    expect(w.find("button").exists()).toBe(false);
    expect(w.find("svg.ui-field__icon").exists()).toBe(true);
    expect(w.classes()).toContain("mine");
    expect(w.find("input").attributes("min")).toBe("2026-01-01");
  });

  it("opens a modal dialog on the chosen day, marks today and the chosen day, and passes axe", async () => {
    const w = open({ modelValue: "2026-09-28" });
    const button = w.find("button.ui-field__toggle");
    expect(button.attributes("aria-label")).toBe("Choose a date");
    expect(button.attributes("aria-haspopup")).toBe("dialog");
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(w.find("svg.ui-field__icon").exists()).toBe(false);
    await button.trigger("click");
    await nextTick();
    const dialog = w.find("[role=dialog]");
    expect(dialog.attributes("aria-modal")).toBe("true");
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(button.attributes("aria-controls")).toBe(dialog.attributes("id"));
    expect(w.find(".ui-calendar__title").text()).toBe("September 2026");
    expect(w.findAll("th").map((th) => th.text())).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(focused()).toBe("2026-09-28");
    const chosen = w.find('[data-day="2026-09-28"]');
    expect(chosen.attributes("aria-selected")).toBe("true");
    expect(chosen.attributes("tabindex")).toBe("0");
    expect(chosen.attributes("aria-label")).toBe(new Intl.DateTimeFormat("en-GB", { dateStyle: "full", timeZone: "UTC" }).format(Date.UTC(2026, 8, 28)));
    expect(chosen.attributes("aria-label")).toContain("Monday");
    expect(w.find('[data-day="2026-09-15"]').attributes("aria-current")).toBe("date");
    expect(w.findAll('[tabindex="0"]')).toHaveLength(1);
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("moves by day, week, month and year, and to the week's start and end", async () => {
    const w = open();
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(focused()).toBe("2026-09-15");
    const steps: [string, KeyboardEventInit, string][] = [
      ["ArrowRight", {}, "2026-09-16"],
      ["ArrowDown", {}, "2026-09-23"],
      ["ArrowLeft", {}, "2026-09-22"],
      ["ArrowUp", {}, "2026-09-15"],
      ["Home", {}, "2026-09-14"],
      ["End", {}, "2026-09-20"],
      ["PageDown", {}, "2026-10-20"],
      ["PageUp", {}, "2026-09-20"],
      ["PageDown", { shiftKey: true }, "2027-09-20"],
      ["PageUp", { shiftKey: true }, "2026-09-20"],
    ];
    for (const [key, init, day] of steps) {
      await press(key, init);
      expect(focused(), key).toBe(day);
    }
    await press("PageDown");
    expect(w.find(".ui-calendar__title").text()).toBe("October 2026");
  });

  it("picks with Enter or a click, closes and returns focus to the button", async () => {
    const w = open();
    const button = w.find("button.ui-field__toggle");
    await button.trigger("click");
    await nextTick();
    await press("ArrowRight");
    await press("Enter");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["2026-09-16"]);
    expect(w.find("[role=dialog]").exists()).toBe(false);
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click");
    await nextTick();
    await w.find('[data-day="2026-09-03"]').trigger("click");
    expect(w.emitted("update:modelValue")?.[1]).toEqual(["2026-09-03"]);
    await button.trigger("click");
    await nextTick();
    expect(focused()).toBe("2026-09-03");
    await press("ArrowLeft");
    await press(" ");
    expect(w.emitted("update:modelValue")?.[2]).toEqual(["2026-09-02"]);
  });

  it("closes on Escape with focus back on the button, and keeps Tab inside the dialog", async () => {
    const w = open();
    const button = w.find("button.ui-field__toggle");
    await button.trigger("click");
    await nextTick();
    const close = w.find("button.ui-calendar__close").element;
    if (!(close instanceof HTMLElement)) throw new Error("no close button");
    close.focus();
    await press("Tab");
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Previous month");
    await press("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(close);
    await press("Escape");
    expect(w.find("[role=dialog]").exists()).toBe(false);
    expect(document.activeElement).toBe(button.element);
    expect(w.emitted("update:modelValue")).toBeUndefined();
  });

  it("respects min and max: clamps focus, disables days and month buttons", async () => {
    const w = open({}, { min: "2026-09-10", max: "2026-09-20" });
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(w.find('[data-day="2026-09-09"]').attributes("aria-disabled")).toBe("true");
    expect(w.find('[data-day="2026-09-10"]').attributes("aria-disabled")).toBeUndefined();
    expect(w.findAll("button.ui-calendar__nav").map((b) => b.attributes("aria-disabled") === "true")).toEqual([true, true]);
    await press("PageDown");
    expect(focused()).toBe("2026-09-20");
    await press("Home");
    await press("Home");
    await press("ArrowUp");
    expect(focused()).toBe("2026-09-10");
    await w.find('[data-day="2026-09-05"]').trigger("click");
    expect(w.emitted("update:modelValue")).toBeUndefined();
  });

  it("changes month with the buttons, keeps typing, and is off while disabled", async () => {
    const w = open({ modelValue: "2026-09-28" });
    await w.find("input").setValue("2026-07-04");
    expect(w.emitted("update:modelValue")?.[0]).toEqual(["2026-07-04"]);
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(w.find(".ui-calendar__title").text()).toBe("July 2026");
    expect(focused()).toBe("2026-07-04");
    const [prev, next] = w.findAll("button.ui-calendar__nav");
    await next?.trigger("click");
    expect(w.find(".ui-calendar__title").text()).toBe("August 2026");
    await prev?.trigger("click");
    await prev?.trigger("click");
    expect(w.find(".ui-calendar__title").text()).toBe("June 2026");
    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await nextTick();
    expect(w.find("[role=dialog]").exists()).toBe(false);
    const off = open({}, { disabled: true });
    expect(off.find("button.ui-field__toggle").attributes("disabled")).toBeDefined();
  });

  it("shows the adjacent months' days muted, out of the tab order, and goes to their month on a click", async () => {
    const w = open({ modelValue: "2026-09-28" });
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    const before = w.find('[data-adjacent="2026-08-31"]');
    expect(before.text()).toBe("31");
    expect(before.classes()).toContain("ui-calendar__day--adjacent");
    expect(before.attributes("aria-hidden")).toBe("true");
    expect(before.attributes("tabindex")).toBeUndefined();
    expect(w.find('[data-day="2026-08-31"]').exists()).toBe(false);
    expect(w.findAll("td").filter((td) => td.text() === "").length).toBe(0);
    expect(w.findAll('[tabindex="0"]')).toHaveLength(1);
    await press("ArrowDown");
    expect(focused()).toBe("2026-10-05");
    expect(w.find(".ui-calendar__title").text()).toBe("October 2026");
    await w.find('[data-adjacent="2026-09-30"]').trigger("click");
    await nextTick();
    expect(w.find(".ui-calendar__title").text()).toBe("September 2026");
    expect(focused()).toBe("2026-09-30");
    expect(w.emitted("update:modelValue")).toBeUndefined();
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("takes Ukrainian shell texts", async () => {
    const uk = { calendarOpen: "Вибрати дату", calendarPrevMonth: "Попередній місяць", calendarNextMonth: "Наступний місяць", close: "Закрити" };
    const w = mountAttached(UiDateField, {
      props: { label: "День", modelValue: "", calendar: true, locale: "uk" },
      global: { provide: { [uiShellConfigKey as symbol]: { text: uk } } },
    });
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(w.find("[role=dialog]").attributes("aria-label")).toBe("Вибрати дату");
    expect(w.findAll("button.ui-calendar__nav").map((b) => b.attributes("aria-label"))).toEqual(["Попередній місяць", "Наступний місяць"]);
    expect(w.find("button.ui-calendar__close").text()).toBe("Закрити");
  });

  // B-261127-date-grid-placement: the browser places it (e2e/date-calendar.spec.ts); here only the two paths.
  it("stays a plain panel without the Popover API and opens as a manual popover with it", async () => {
    const plain = open();
    await plain.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(plain.find("[role=dialog]").attributes("popover")).toBeUndefined();
    plain.unmount();
    const shown: Element[] = [];
    Object.defineProperty(HTMLElement.prototype, "showPopover", {
      configurable: true,
      value(this: Element) {
        shown.push(this);
      },
    });
    try {
      const w = open();
      await w.find("button.ui-field__toggle").trigger("click");
      await nextTick();
      const panel = w.find("[role=dialog]");
      expect(panel.attributes("popover")).toBe("manual");
      expect(shown).toEqual([panel.element]);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "showPopover");
    }
  });

  it("starts the week on Sunday for en-US", async () => {
    const w = open({ locale: "en-US" });
    await w.find("button.ui-field__toggle").trigger("click");
    await nextTick();
    expect(w.findAll("th")[0]?.text()).toBe("Sun");
    expect(w.findAll("th")[0]?.attributes("abbr")).toBe("Sunday");
  });
});
