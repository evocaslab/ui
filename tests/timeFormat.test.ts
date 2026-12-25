// formatTime / parseTime / formatDate and the hour-cycle time and date-time fields. Synthetic values only.
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { formatDate, formatDateTime, formatTime, parseTime, uiShellConfigKey, UiDateTimeField, UiTimeField } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

describe("formatTime and parseTime", () => {
  it("formats h23 by default and h12 on request, including midnight and noon", () => {
    expect(formatTime("21:05")).toBe("21:05");
    expect(formatTime("09:05", { hourCycle: "h23" })).toBe("09:05");
    expect(formatTime("21:05", { hourCycle: "h12" })).toBe("9:05 PM");
    expect(formatTime("00:00", { hourCycle: "h12" })).toBe("12:00 AM");
    expect(formatTime("12:30", { hourCycle: "h12" })).toBe("12:30 PM");
    expect(formatTime(new Date(2026, 0, 5, 7, 8), { hourCycle: "h12" })).toBe("7:08 AM");
    expect(formatTime("25:00")).toBe("");
    expect(formatTime("nope")).toBe("");
  });

  it("parses typed text to the canonical HH:mm", () => {
    const table: [string, string | null][] = [
      ["9:30", "09:30"], ["930", "09:30"], ["0930", "09:30"], ["21", "21:00"], ["21:05", "21:05"],
      ["9:30 pm", "21:30"], ["9pm", "21:00"], ["12:00 AM", "00:00"], ["12:15 pm", "12:15"], ["9.30", "09:30"],
      ["24:00", null], ["12:60", null], ["13 pm", null], ["", null], ["abc", null],
    ];
    for (const [text, expected] of table) expect(parseTime(text), text).toBe(expected);
  });

  it("takes an m or a dot only as part of an AM/PM marker", () => {
    for (const text of ["10m", "9:30m", "12.", "9 m"]) expect(parseTime(text), text).toBeNull();
    for (const text of ["9a", "9a.", "9 am", "9 a.m."]) expect(parseTime(text), text).toBe("09:00");
  });

  it("ignores surrounding space and does not stall on a long run of it", () => {
    expect(parseTime("  9:30 pm  ")).toBe("21:30");
    expect(parseTime(`9${" ".repeat(100_000)}pm`)).toBe("21:00");
    expect(parseTime(`9${" ".repeat(100_000)}x`)).toBeNull();
  });

  it("round-trips every minute in both cycles", () => {
    for (let minute = 0; minute < 1440; minute += 1) {
      const value = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      expect(parseTime(formatTime(value, { hourCycle: "h12" }))).toBe(value);
      expect(parseTime(formatTime(value))).toBe(value);
    }
  });

  it("formats dates in the given locale", () => {
    expect(formatDate("2026-09-28", { locale: "en-GB" })).toBe("28 Sept 2026");
    expect(formatDate("garbage")).toBe("");
    expect(formatDateTime(new Date(2026, 8, 28, 21, 5), { locale: "en-GB", hourCycle: "h12" })).toBe("28 Sept 2026 9:05 PM");
  });
});

describe("UiTimeField hour cycle", () => {
  it("shows h23 by default, parses typed text on change and emits the canonical value", async () => {
    const w = mountAttached(UiTimeField, { props: { label: "Time", modelValue: "21:05" } });
    const input = w.find("input");
    expect(input.attributes("type")).toBe("text");
    expect(input.element.value).toBe("21:05");
    await input.setValue("930");
    await input.trigger("change");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual(["09:30"]);
  });

  it("shows h12 text and accepts a pm entry", async () => {
    const w = mountAttached(UiTimeField, { props: { label: "Time", modelValue: "21:05", hourCycle: "h12" } });
    const input = w.find("input");
    expect(input.element.value).toBe("9:05 PM");
    await input.setValue("7:15 am");
    await input.trigger("change");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual(["07:15"]);
  });

  it("Enter commits; an invalid text is announced and leaves the model alone; empty clears", async () => {
    const w = mountAttached(UiTimeField, { props: { label: "Time", modelValue: "10:00" } });
    const input = w.find("input");
    await input.setValue("99:99");
    await input.trigger("keydown", { key: "Enter" });
    expect(w.emitted("update:modelValue")).toBeUndefined();
    expect(input.attributes("aria-invalid")).toBe("true");
    expect(w.text()).toContain("Enter a time");
    await input.setValue("");
    await input.trigger("change");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual([""]);
  });

  it("native keeps the browser time input", () => {
    const w = mountAttached(UiTimeField, { props: { label: "Time", modelValue: "", hourCycle: "native" } });
    expect(w.find("input").attributes("type")).toBe("time");
  });

  it("has no axe violations in either cycle", async () => {
    mountAttached(UiTimeField, { props: { label: "Time", modelValue: "08:00" } });
    mountAttached(UiTimeField, { props: { label: "Time 12", modelValue: "08:00", hourCycle: "h12" } });
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});

describe("UiDateTimeField hour cycle", () => {
  it("joins a date and a typed time into YYYY-MM-DDTHH:MM, and is empty until both are set", async () => {
    const w = mountAttached(UiDateTimeField, { props: { label: "Starts", modelValue: "" } });
    await w.find('input[type="date"]').setValue("2026-09-28");
    expect(w.emitted("update:modelValue")).toBeUndefined(); // still empty: no time yet
    const time = w.find('input[type="text"]');
    await time.setValue("9:30 pm");
    await time.trigger("change");
    expect(w.emitted("update:modelValue")?.at(-1)).toEqual(["2026-09-28T21:30"]);
  });

  it("disables both parts when `disabled` is set, and keeps class on the root", () => {
    const w = mountAttached(UiDateTimeField, { props: { label: "Starts", modelValue: "", disabled: true, class: "mine" } });
    expect(w.find<HTMLInputElement>('input[type="date"]').element.disabled).toBe(true);
    expect(w.find<HTMLInputElement>('input[type="text"]').element.disabled).toBe(true);
    expect(w.classes()).toContain("mine");
    expect(w.attributes("disabled")).toBeUndefined();
  });

  it("makes both parts read-only when `readonly` is set", () => {
    const w = mountAttached(UiDateTimeField, { props: { label: "Starts", modelValue: "" }, attrs: { readonly: true } });
    expect(w.find<HTMLInputElement>('input[type="date"]').element.readOnly).toBe(true);
    expect(w.find<HTMLInputElement>('input[type="text"]').element.readOnly).toBe(true);
  });

  it("takes the time label and the invalid-time text from the shell texts", async () => {
    const global = {
      provide: { [uiShellConfigKey as symbol]: { text: { dateTimeTimePart: "{label} — час", timeInvalid: "Не час" } } },
    };
    const w = mountAttached(UiDateTimeField, { props: { label: "Старт", modelValue: "" }, global });
    expect(w.text()).toContain("Старт — час");
    const time = w.find('input[type="text"]');
    await time.setValue("nonsense");
    await time.trigger("change");
    expect(w.text()).toContain("Не час");
    expect(w.text()).not.toContain("Enter a time");
  });

  it("shows an existing value in the cycle and has no axe violations", async () => {
    const w = mountAttached(UiDateTimeField, { props: { label: "Starts", modelValue: "2026-09-28T21:30", hourCycle: "h12" } });
    expect(w.find<HTMLInputElement>('input[type="text"]').element.value).toBe("9:30 PM");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });
});
