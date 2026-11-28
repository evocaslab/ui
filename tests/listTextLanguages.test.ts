import { describe, expect, it } from "vitest";

import { DEFAULT_LIST_TEXT, LIST_TEXT_RU, LIST_TEXT_UK, type ListText } from "../src";

const placeholders = (template: string): string[] => [...template.matchAll(/\{(\w+)\}/g)].map((match) => match[1] ?? "").sort();

describe.each([
  ["LIST_TEXT_UK", LIST_TEXT_UK],
  ["LIST_TEXT_RU", LIST_TEXT_RU],
] as [string, ListText][])("%s", (_name, set) => {
  it("covers every key of the English texts and no other", () => {
    expect(Object.keys(set).sort()).toEqual(Object.keys(DEFAULT_LIST_TEXT).sort());
  });

  it("keeps the placeholders of each English text", () => {
    for (const [key, english] of Object.entries(DEFAULT_LIST_TEXT)) {
      expect(placeholders(set[key as keyof ListText]), key).toEqual(placeholders(english));
    }
  });

  it("translates the texts (no English string left)", () => {
    const words = (template: string): boolean => /[a-z]{3}/i.test(template.replace(/\{\w+\}/g, ""));
    const untranslated = Object.entries(DEFAULT_LIST_TEXT).filter(([key, english]) => words(english) && set[key as keyof ListText] === english);
    expect(untranslated.map(([key]) => key)).toEqual([]);
  });
});
