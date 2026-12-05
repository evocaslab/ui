// useShellPrefs over a ShellPrefsStore (B-261204-shell-menu-modes-and-prefs): async read, ordered writes, failed and
// stale versioned writes.
import { flushPromises } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { useShellPrefs, type ShellPrefs, type ShellPrefsStore } from "../src";

describe("useShellPrefs", () => {
  it("is ready at once over a sync store and has the defaults when nothing is stored", () => {
    const prefs = useShellPrefs({ read: () => undefined, write: () => undefined });
    expect(prefs.ready.value).toBe(true);
    expect(prefs.prefs.value).toEqual({ mode: "full", side: "start" });
  });

  it("ignores a change until an async read is in, then shows the stored value", async () => {
    const writes: ShellPrefs[] = [];
    const prefs = useShellPrefs({ read: () => Promise.resolve({ mode: "hover", side: "end" }), write: (value) => void writes.push(value) });
    expect(prefs.ready.value).toBe(false);
    prefs.set({ mode: "compact" });
    expect(prefs.prefs.value.mode).toBe("full");
    await flushPromises();
    expect(prefs.prefs.value).toEqual({ mode: "hover", side: "end" });
    prefs.set({ mode: "compact" });
    await flushPromises();
    expect(writes).toEqual([{ mode: "compact", side: "end" }]);
  });

  it("writes in order and skips a change that changes nothing", async () => {
    const writes: string[] = [];
    const prefs = useShellPrefs({ read: () => undefined, write: (value) => void writes.push(value.mode) });
    prefs.set({ mode: "full" });
    prefs.set({ mode: "compact" });
    prefs.set({ mode: "hover" });
    await flushPromises();
    // Each write carries the value as it is then (like the pins), so the last one is always the latest choice.
    expect(writes.at(-1)).toBe("hover");
    expect(writes).not.toContain("full");
  });

  it("puts back the last accepted value and sets error when a write fails", async () => {
    const prefs = useShellPrefs({ read: () => ({ mode: "compact" }), write: () => Promise.reject(new Error("offline")) });
    prefs.set({ mode: "hidden" });
    expect(prefs.prefs.value.mode).toBe("hidden");
    await flushPromises();
    expect(prefs.prefs.value.mode).toBe("compact");
    expect(prefs.error.value).toBeInstanceOf(Error);
  });

  it("a stale versioned write is refused: the stored value is read again and wins", async () => {
    let stored: ShellPrefs = { mode: "full", side: "start" };
    let version = 1;
    const store: ShellPrefsStore = {
      read: () => stored,
      write: (value, sent) => {
        if (sent !== undefined && sent !== String(version)) return Promise.reject(new Error("stale"));
        stored = value;
        version += 1;
        return { version: String(version) };
      },
    };
    const prefs = useShellPrefs(store);
    prefs.set({ mode: "compact" });
    await flushPromises();
    // Another device writes meanwhile: the version moves on.
    stored = { mode: "hidden", side: "start" };
    version += 1;
    prefs.set({ mode: "hover" });
    await flushPromises();
    expect(prefs.prefs.value).toEqual({ mode: "hidden", side: "start" });
  });

  it("maps the v1 names and drops anything invalid from the store", async () => {
    const prefs = useShellPrefs({ read: () => ({ mode: "rail" as never, side: "up" as never }), write: () => undefined });
    await flushPromises();
    expect(prefs.prefs.value).toEqual({ mode: "compact", side: "start" });
  });
});
