import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import UiVersionInfo from "../src/UiVersionInfo.vue";
import { buildAboutDiagnostics } from "../src/shell/aboutDiagnostics";
import { formatVersionDate } from "../src/shell/versionDate";

const now = Date.parse("2026-11-19T06:00:47Z");

describe("formatVersionDate", () => {
  it("shows a date-time in the given zone with the zone name and the age", () => {
    const text = formatVersionDate("2026-11-19T05:00:47+02:00", { locale: "en-GB", timeZone: "Europe/Kyiv", now });
    expect(text).toContain("05:00");
    expect(text).toMatch(/EET|GMT\+2/);
    expect(text).toContain("3 hours ago");
  });

  it("reads a date-time without an offset as UTC and leaves out the age without `now`", () => {
    const text = formatVersionDate("2026-11-19 03:00:47", { locale: "en-GB", timeZone: "UTC" });
    expect(text).toContain("03:00");
    expect(text).toContain("UTC");
    expect(text).not.toContain("ago");
  });

  it.each(["2026-11-19", "today", "2026-13-45T99:99:00"])("leaves %j as it is", (value) => {
    expect(formatVersionDate(value, { now })).toBe(value);
  });

  it("is what UiVersionInfo shows for a date", () => {
    const info = mount(UiVersionInfo, { props: { page: { version: "1.0.0", date: "2026-11-19T03:00:47Z" }, timeZone: "UTC", locale: "en-GB" } });
    expect(info.find("[data-row=page]").text()).toMatch(/03:00 UTC, /);
    info.unmount();
  });

  it("puts the zone name into the copied diagnostics", () => {
    const text = buildAboutDiagnostics({ name: "Demo", page: { version: "1.0.0", date: "2026-11-19T03:00:47Z" }, timeZone: "UTC" });
    expect(text).toContain("UTC");
  });
});
