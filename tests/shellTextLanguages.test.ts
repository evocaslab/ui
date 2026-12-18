import { describe, expect, it } from "vitest";

import { DEFAULT_PAGE_TEXT, DEFAULT_SHELL_TEXT, PAGE_TEXT_UK, SHELL_TEXT_UK, missingShellText } from "../src";

const placeholders = (template: string): string[] => [...new Set([...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? ""))].sort();
const flat = (value: string | string[]): string => (Array.isArray(value) ? value.join(" ") : value);
const words = (template: string): boolean => /[a-z]{3}/i.test(template.replace(/\{\w+\}/g, ""));
// The same in Ukrainian: an abbreviation.
const SAME = new Set(["versionApi"]);

describe.each([
  ["SHELL_TEXT_UK", SHELL_TEXT_UK, DEFAULT_SHELL_TEXT],
  ["PAGE_TEXT_UK", PAGE_TEXT_UK, DEFAULT_PAGE_TEXT],
] as [string, object, object][])("%s", (_name, set, defaults) => {
  const translated = new Map<string, string | string[]>(Object.entries(set));
  const english = Object.entries(defaults) as [string, string | string[]][];

  it("covers every key of the English texts and no other", () => {
    expect([...translated.keys()].sort()).toEqual(Object.keys(defaults).sort());
  });

  it("keeps the placeholders of each English text", () => {
    for (const [key, value] of english) {
      expect(placeholders(flat(translated.get(key) ?? "")), key).toEqual(placeholders(flat(value)));
    }
  });

  it("translates the texts (no English string left)", () => {
    const untranslated = english.filter(([key, value]) => !SAME.has(key) && words(flat(value)) && flat(translated.get(key) ?? "") === flat(value));
    expect(untranslated.map(([key]) => key)).toEqual([]);
  });
});

describe("SHELL_TEXT_UK forms", () => {
  it("leaves no shell text in English", () => {
    expect(missingShellText({ text: SHELL_TEXT_UK })).toEqual([]);
  });

  it("gives every plural message one, few and many", () => {
    for (const [key, english] of Object.entries(DEFAULT_SHELL_TEXT)) {
      if (typeof english === "string" && english.includes("|")) {
        expect(String(SHELL_TEXT_UK[key as keyof typeof SHELL_TEXT_UK]).split("|"), key).toHaveLength(3);
      }
    }
  });

  it("has as many password strength levels as English", () => {
    expect(SHELL_TEXT_UK.passwordStrengthLevels).toHaveLength(DEFAULT_SHELL_TEXT.passwordStrengthLevels.length);
  });
});
