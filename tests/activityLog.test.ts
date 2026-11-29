import { describe, expect, it } from "vitest";

import { activityText, createActivityLog } from "../src";

const T0 = Date.UTC(2026, 10, 29, 14, 5, 9);

describe("createActivityLog", () => {
  it("pushes entries oldest first with an id and a time", () => {
    const log = createActivityLog();
    const first = log.push({ level: "info", message: "Connecting", time: T0 });
    const second = log.push({ level: "success", message: "Connected" });
    expect(log.entries.map((entry) => entry.message)).toEqual(["Connecting", "Connected"]);
    expect(first.id).not.toBe(second.id);
    expect(first.time).toBe(T0);
    expect(typeof second.time).toBe("number");
  });

  it("replaces an entry with the same id in place and keeps its dismissed mark", () => {
    const log = createActivityLog();
    log.push({ id: "conn", level: "error", message: "Offline" });
    log.push({ level: "info", message: "Later" });
    log.dismiss("conn");
    const replaced = log.push({ id: "conn", level: "error", message: "Still offline", detail: "ECONNRESET" });
    expect(log.entries.map((entry) => entry.message)).toEqual(["Still offline", "Later"]);
    expect(replaced.dismissed).toBe(true);
    expect(log.entries[0]?.detail).toBe("ECONNRESET");
  });

  it("drops the oldest entry that is not an open error when over max", () => {
    const log = createActivityLog({ max: 3 });
    log.push({ id: "e1", level: "error", message: "Open error" });
    log.push({ id: "i1", level: "info", message: "One" });
    log.push({ id: "i2", level: "info", message: "Two" });
    log.push({ id: "i3", level: "info", message: "Three" });
    expect(log.entries.map((entry) => entry.id)).toEqual(["e1", "i2", "i3"]);
    log.dismiss("e1");
    log.push({ id: "i4", level: "info", message: "Four" });
    expect(log.entries.map((entry) => entry.id)).toEqual(["i2", "i3", "i4"]);
  });

  it("lists open errors and closes them with dismiss and dismissAll", () => {
    const log = createActivityLog();
    log.push({ id: "a", level: "error", message: "A" });
    log.push({ id: "b", level: "warning", message: "B" });
    log.push({ id: "c", level: "error", message: "C" });
    expect(log.openErrors.map((entry) => entry.id)).toEqual(["a", "c"]);
    log.dismiss("a");
    expect(log.openErrors.map((entry) => entry.id)).toEqual(["c"]);
    log.dismissAll();
    expect(log.openErrors).toEqual([]);
    expect(log.entries).toHaveLength(3);
  });

  it("clear empties the log", () => {
    const log = createActivityLog();
    log.push({ level: "info", message: "x" });
    log.clear();
    expect(log.entries).toEqual([]);
  });
});

describe("activityText", () => {
  it("writes one line per entry with the time, level, source and message, and indented detail lines", () => {
    const text = activityText(
      [
        { id: "1", time: T0, level: "info", message: "Connecting" },
        { id: "2", time: T0 + 1000, level: "error", source: "Login", message: "Could not sign in", detail: "flood_wait: FLOOD_WAIT_X 42\nretry later" },
      ],
      { timeZone: "UTC" },
    );
    expect(text).toBe(
      [
        "2026-11-29 14:05:09 INFO Connecting",
        "2026-11-29 14:05:10 ERROR [Login] Could not sign in",
        "  flood_wait: FLOOD_WAIT_X 42",
        "  retry later",
      ].join("\n"),
    );
  });
});
