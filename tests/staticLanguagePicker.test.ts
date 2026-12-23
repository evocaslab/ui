// The framework-free language picker (src/static): 2, 5 and 20 languages, storage, <html lang>, axe, flags.
import axe from "axe-core";
import { readFileSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { flagSvg } from "../src/static/flags";
import { axeOptions } from "./helpers";

const script = resolve(process.cwd(), "src/static/language-picker.js");
const source = readFileSync(script, "utf8");

function load(html: string): void {
  document.body.innerHTML = html;
  document.documentElement.removeAttribute("data-ui-lang-ready"); /* a fresh page */
  (0, eval)(source);
}
const segmented = `<div class="ui-lang" data-ui-lang role="group" aria-label="Language">
  <button type="button" lang="en" aria-current="true">English</button>
  <button type="button" lang="ar" dir="rtl">العربية</button></div>`;
function select(count: number): string {
  const codes = ["en", "uk", "de", "fr", "pl", "nl", "it", "es", "ro", "bg", "lt", "et", "hu", "pt", "cs", "sk", "sl", "hr", "sv", "ar"];
  const options = codes.slice(0, count).map((c) => `<option value="${c}" lang="${c}">Name ${c}</option>`);
  return `<select class="ui-lang__select" data-ui-lang aria-label="Language">${options.join("")}</select>`;
}

beforeEach(() => {
  localStorage.clear();
  document.documentElement.setAttribute("lang", "en");
  document.documentElement.removeAttribute("dir");
  document.documentElement.removeAttribute("data-ui-lang-ready");
});
afterEach(() => {
  document.body.innerHTML = "";
});

describe("static language picker", () => {
  it("stays under 2 KB of script", () => {
    expect(statSync(script).size).toBeLessThan(2048);
  });

  it("buttons: click sets aria-current, <html lang>, dir and storage, and fires an event", () => {
    load(segmented);
    const seen: string[] = [];
    document.addEventListener("ui-language", (e) => seen.push((e as CustomEvent<{ lang: string }>).detail.lang));
    document.querySelector<HTMLButtonElement>("button[lang=ar]")?.click();
    expect(document.documentElement.lang).toBe("ar");
    expect(document.documentElement.dir).toBe("rtl");
    expect(localStorage.getItem("ui-lang")).toBe("ar");
    expect(document.querySelector("[aria-current=true]")?.getAttribute("lang")).toBe("ar");
    expect(document.querySelectorAll("[aria-current]")).toHaveLength(1);
    expect(seen).toEqual(["ar"]);
  });

  it.each([5, 20])("select with %i languages: change applies the choice", (count) => {
    load(select(count));
    const el = document.querySelector("select");
    expect(el?.options).toHaveLength(count);
    if (el === null) throw new Error("no select");
    el.value = "de";
    el.dispatchEvent(new Event("change"));
    expect(document.documentElement.lang).toBe("de");
    expect(document.querySelector("option[aria-current=true]")?.getAttribute("value")).toBe("de");
  });

  it("restores a stored choice and ignores one that is not offered", () => {
    localStorage.setItem("ui-lang", "uk");
    load(select(5));
    expect(document.documentElement.lang).toBe("uk");
    expect(document.querySelector("select")?.value).toBe("uk");
    document.documentElement.setAttribute("lang", "en");
    localStorage.setItem("ui-lang", "xx");
    load(select(5));
    expect(document.documentElement.lang).toBe("en");
  });

  it("a link with a real address is not cancelled", () => {
    load(`<nav data-ui-lang aria-label="Language"><a href="/uk/" lang="uk">Українська</a><a href="/en/" lang="en" aria-current="true">English</a></nav>`);
    const event = new MouseEvent("click", { bubbles: true, cancelable: true });
    document.querySelector("a[lang=uk]")?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(localStorage.getItem("ui-lang")).toBe("uk");
  });

  it("a stored choice never changes the language of a page whose choice is a real link", () => {
    localStorage.setItem("ui-lang", "ar");
    load(`<nav data-ui-lang aria-label="Language"><a href="/ar/" lang="ar" dir="rtl">العربية</a><a href="/en/" lang="en">English</a></nav>`);
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dir).toBe("");
    expect(document.querySelector("[aria-current=true]")?.getAttribute("lang")).toBe("en");
  });

  it.each([
    ["2 buttons", segmented],
    ["5 options", select(5)],
    ["20 options", select(20)],
  ])("axe passes for %s", async (_name, html) => {
    load(html);
    const results = await axe.run(document.body, axeOptions);
    expect(results.violations).toEqual([]);
  });
});

describe("picker inside ui.js and ui.css", () => {
  const read = (file: string): string => readFileSync(resolve(process.cwd(), "src/static", file), "utf8");
  const bodyOf = (file: string): string => file.slice(file.indexOf("\n") + 1);

  it("carries the picker script and rules unchanged", () => {
    expect(read("ui.js")).toContain(bodyOf(read("language-picker.js")));
    expect(read("ui.css")).toContain(bodyOf(read("language-picker.css")));
  });

  it("loading both scripts binds each picker once", () => {
    load(segmented);
    (0, eval)(source);
    let count = 0;
    document.addEventListener("ui-language", () => (count += 1));
    document.querySelector<HTMLButtonElement>("button[lang=ar]")?.click();
    expect(count).toBe(1);
  });
});

describe("flagSvg", () => {
  it("is a decorative inline svg for a drawn region and empty otherwise", () => {
    const svg = flagSvg("ua");
    expect(svg).toContain('aria-hidden="true"');
    expect(svg).toContain("<rect");
    expect(flagSvg("ZZ")).toBe("");
    expect(flagSvg(undefined)).toBe("");
  });
});

describe("static css", () => {
  it("keeps 44 px targets", () => {
    expect(readFileSync(resolve(process.cwd(), "src/static/language-picker.css"), "utf8")).toContain("min-height: 2.75rem");
  });
});
