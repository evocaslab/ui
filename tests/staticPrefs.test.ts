// The framework-free display preferences (src/static/prefs.js, prefs.css): defaults, stored values, blocked storage, time
// formatting, the "Display" control, size (B-261124-offline-html-user-preferences).
import axe from "axe-core";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

import { axeOptions } from "./helpers";

const read = (path: string): string => readFileSync(resolve(process.cwd(), path), "utf8");
const script = read("src/static/prefs.js");
const css = read("src/static/prefs.css");
const demo = read("demo/static-prefs.html");
/** The written size number (the backlog item's hard limit): growth needs a new number here and in entryBudgets.json. */
const MAX_BYTES = 3 * 1024;
const KEY = "ui.display.v1";

/** The demo page's "Display" control, so the tests run the markup the docs show. */
const control = new DOMParser().parseFromString(demo, "text/html").querySelector("ui-display")?.outerHTML ?? "";

const times = `<time id="at" datetime="2026-12-19T12:05:00Z">server at</time>
<time id="summer" datetime="2026-07-01T21:30:00+00:00">server summer</time>
<time id="date" datetime="2026-12-19">server date</time>
<time id="floating" datetime="2026-12-19T14:05">server floating</time>
<time id="clock" datetime="00:07">server clock</time>
<time id="bad" datetime="2026-02-30">server bad</time>
<time id="late" datetime="2026-12-19T25:00:00Z">server late</time>
<time id="words" datetime="next week">server words</time>
<time id="month" datetime="2026-12">server month</time>`;

interface Options {
  stored?: string;
  blocked?: boolean;
  lang?: string;
  zone?: string;
}

interface Page {
  doc: Document;
  store: Map<string, string>;
  text: (id: string) => string;
  choose: (name: string, value: string) => void;
}

/** A fresh document per test: the script binds its listeners to the document it is given. */
function load({ stored, blocked = false, lang = "en", zone }: Options = {}): Page {
  const doc = document.implementation.createHTMLDocument("t");
  doc.documentElement.lang = lang;
  if (zone !== undefined) doc.documentElement.setAttribute("data-time-zone", zone);
  doc.body.innerHTML = control + times;
  const store = new Map<string, string>(stored === undefined ? [] : [[KEY, stored]]);
  const win = {
    get localStorage() {
      if (blocked) throw new DOMException("blocked", "SecurityError");
      return { getItem: (key: string) => store.get(key) ?? null, setItem: (key: string, value: string) => void store.set(key, value) };
    },
  };
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- reason: runs the classic script against this document
  new Function("window", "document", script)(win, doc);
  doc.dispatchEvent(new Event("DOMContentLoaded"));
  return {
    doc,
    store,
    text: (id) => doc.getElementById(id)?.textContent ?? "",
    choose: (name, value) => {
      const radio = doc.querySelector<HTMLInputElement>(`[data-pref="${name}"] input[value="${value}"]`);
      if (radio === null) throw new Error(`no radio ${name}=${value}`);
      radio.checked = true;
      radio.dispatchEvent(new Event("change", { bubbles: true }));
    },
  };
}
const attrs = (page: Page): (string | null)[] => ["data-density", "data-motion"].map((name) => page.doc.documentElement.getAttribute(name));
const checked = (page: Page): string[] => [...page.doc.querySelectorAll<HTMLInputElement>("[data-pref] input:checked")].map((input) => input.value);

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("static display preferences: files", () => {
  it("keep prefs.js under its written size number, with no network, eval or inline handler", () => {
    expect(statSync(resolve(process.cwd(), "src/static/prefs.js")).size).toBeLessThan(MAX_BYTES);
    expect(script).not.toMatch(/^\s*(import|export)\b|\?\.|\?\?|\.replaceAll\(|\.at\(|structuredClone/m);
    expect(script).not.toMatch(/\beval\(|\bfetch\(|XMLHttpRequest|sendBeacon|https?:\/\/|\.style\b|"style"|\bon\w+=/);
  });

  it("carry no url or import, reduce motion by attribute and by system, and hide the control in print", () => {
    expect(css).not.toMatch(/url\(|@import/);
    expect(css).toContain(':root[data-motion="reduce"] *');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*:root:not\(\[data-motion="full"\]\) \*/);
    expect(css).toMatch(/@media print \{\s*ui-display \{\s*display: none;/);
    expect(css).toMatch(/:root:not\(\[data-motion\]\) ui-display \{\s*display: none;/);
  });
});

describe("static display preferences: defaults and storage", () => {
  it("uses h23, normal density and system motion, and stores nothing until a choice", () => {
    const page = load();
    expect(attrs(page)).toEqual(["normal", "system"]);
    expect(checked(page)).toEqual(["h23", "normal", "system"]);
    expect(page.store.size).toBe(0);
  });

  it("applies the attributes before the document is parsed to the end", () => {
    const doc = document.implementation.createHTMLDocument("t");
    Object.defineProperty(doc, "readyState", { value: "loading" });
    // eslint-disable-next-line @typescript-eslint/no-implied-eval -- reason: runs the classic script against this document
    new Function("window", "document", script)({ localStorage: { getItem: () => '{"density":"compact"}' } }, doc);
    expect(doc.documentElement.getAttribute("data-density")).toBe("compact");
  });

  it("takes the stored values", () => {
    const page = load({ stored: JSON.stringify({ hourCycle: "h12", density: "compact", motion: "reduce" }) });
    expect(attrs(page)).toEqual(["compact", "reduce"]);
    expect(checked(page)).toEqual(["h12", "compact", "reduce"]);
    expect(page.text("at")).toBe("19 Dec 2026, 2:05 pm");
  });

  it.each(["{not json", "null", "7", '{"density":"huge","hourCycle":"h24","motion":["full"]}'])("falls back to the defaults for %s", (stored) => {
    const page = load({ stored });
    expect(attrs(page)).toEqual(["normal", "system"]);
    expect(page.text("at")).toBe("19 Dec 2026, 14:05");
  });

  it("works with blocked storage: defaults, and a choice lasts for the page", () => {
    const page = load({ blocked: true });
    expect(attrs(page)).toEqual(["normal", "system"]);
    page.choose("density", "comfortable");
    page.choose("hourCycle", "h12");
    expect(attrs(page)).toEqual(["comfortable", "system"]);
    expect(page.text("at")).toBe("19 Dec 2026, 2:05 pm");
  });

  it("stores a choice as one JSON value and reformats at once", () => {
    const page = load();
    page.choose("motion", "full");
    page.choose("hourCycle", "h12");
    expect(JSON.parse(page.store.get(KEY) ?? "")).toEqual({ hourCycle: "h12", density: "normal", motion: "full" });
    expect(attrs(page)).toEqual(["normal", "full"]);
    expect(page.text("clock")).toBe("12:07 am");
    page.choose("hourCycle", "h23");
    expect(page.text("clock")).toBe("00:07");
  });

  it("ignores a change from any other input", () => {
    const page = load();
    page.doc.querySelector('input[name="ui-theme"][value="dark"]')?.dispatchEvent(new Event("change", { bubbles: true }));
    expect(page.store.size).toBe(0);
  });
});

describe("static display preferences: times", () => {
  it("shows 24 h, day-month-year, in Europe/Kyiv to an en-US browser", () => {
    vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US"] });
    for (const lang of ["en", "en-US", ""]) {
      const page = load({ lang });
      expect(page.text("at"), lang).toBe("19 Dec 2026, 14:05");
      expect(page.text("summer"), lang).toBe("2 Jul 2026, 00:30");
    }
  });

  it("keeps a date a date in any zone, and shows a time without an offset as written", () => {
    for (const zone of ["Pacific/Kiritimati", "America/Adak", "auto"]) {
      const page = load({ zone });
      expect(page.text("date"), zone).toBe("19 Dec 2026");
      expect(page.text("floating"), zone).toBe("19 Dec 2026, 14:05");
    }
  });

  it("follows data-time-zone on <html>, with auto as the device zone", () => {
    expect(load({ zone: "Asia/Tokyo" }).text("at")).toBe("19 Dec 2026, 21:05");
    const device = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(Date.UTC(2026, 11, 19, 12, 5));
    expect(load({ zone: "auto" }).text("at")).toBe(`19 Dec 2026, ${device}`);
  });

  it("keeps the server text of an invalid value, or with an unknown zone", () => {
    const page = load();
    expect([page.text("bad"), page.text("late"), page.text("words"), page.text("month")]).toEqual(["server bad", "server late", "server words", "server month"]);
    expect(load({ zone: "Mars/Olympus" }).text("at")).toBe("server at");
  });

  it("reformats on the ui-language event, in the page's language", () => {
    const page = load();
    page.doc.documentElement.lang = "uk";
    page.doc.dispatchEvent(new CustomEvent("ui-language", { detail: { lang: "uk" } }));
    expect(page.text("date")).toBe(new Intl.DateTimeFormat("uk", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(Date.UTC(2026, 11, 19)));
    expect(page.text("date")).toContain("груд.");
  });
});

describe("static display preferences: the control", () => {
  it("passes axe", async () => {
    document.body.innerHTML = control;
    const result = await axe.run(document.body, axeOptions);
    expect(result.violations).toEqual([]);
  });
});
