import { describe, expect, it } from "vitest";

import { fromMilli, parseQuantity, pluralFormProblems, quantityStep, toMilli, uiPlural } from "../src";

describe("uiPlural", () => {
  const ru = ["день", "дня", "дней"];
  it.each([
    [1, "день"],
    [2, "дня"],
    [4, "дня"],
    [5, "дней"],
    [11, "дней"],
    [21, "день"],
    [22, "дня"],
    [1.5, "дней"],
  ])("ru %s", (count, word) => {
    expect(uiPlural(count, ru, "ru")).toBe(word);
  });
  it("en uses two forms", () => {
    expect(uiPlural(1, ["day", "days"])).toBe("day");
    expect(uiPlural(0, ["day", "days"])).toBe("days");
    expect(uiPlural(2, ["day", "days"])).toBe("days");
  });
  it("no forms gives an empty string", () => {
    expect(uiPlural(1, [])).toBe("");
  });
});

describe("pluralFormProblems", () => {
  it("is empty when the locales agree", () => {
    expect(
      pluralFormProblems({ en: { a: { n: "day | days" } }, ru: { a: { n: "0 | день | дня | дней" } } }),
    ).toEqual([]);
  });
  it("names a wrong count and a missing message", () => {
    expect(
      pluralFormProblems({ en: { n: "day | days", m: "x | y" }, ru: { n: "a | b | c | d | e" } }),
    ).toEqual(["ru: m is missing", "ru: n has 5 forms, expected 2 or 3 or 4"]);
  });
  it("allows a zero form and a custom count per locale", () => {
    expect(pluralFormProblems({ en: { n: "none | one | many" }, ru: { n: "один | много" } })).toEqual([]);
    expect(pluralFormProblems({ en: { n: "a | b | c" } }, { en: 2 })).toEqual(["en: n has 3 forms, expected 2"]);
  });
  it("ignores messages without a plural", () => {
    expect(pluralFormProblems({ en: { a: "hi" }, ru: { a: "привет" } })).toEqual([]);
  });
});

describe("quantity", () => {
  it.each([
    ["1,5", 1500],
    ["1.5", 1500],
    ["0.25", 250],
    [" 2 ", 2000],
    ["0.001", 1],
    ["0", 0],
  ])("parses %s", (text, milli) => {
    expect(parseQuantity(text)).toEqual({ kind: "ok", milli });
  });
  it("tells empty from invalid", () => {
    expect(parseQuantity("  ")).toEqual({ kind: "empty" });
    for (const bad of ["abc", "-1", "1.2345", "1,2,3", "1.", ".5", "1e3"]) {
      expect(parseQuantity(bad)).toEqual({ kind: "invalid" });
    }
    expect(toMilli("")).toBeNull();
    expect(toMilli("x")).toBeNull();
    expect(toMilli("0,3")).toBe(300);
  });
  it("is exact where floats are not", () => {
    expect((toMilli("0.1") ?? 0) + (toMilli("0.2") ?? 0)).toBe(toMilli("0.3"));
  });
  it("formats without trailing zeros", () => {
    expect(fromMilli(1500)).toBe("1.5");
    expect(fromMilli(1500, ",")).toBe("1,5");
    expect(fromMilli(2000)).toBe("2");
    expect(fromMilli(250, ",")).toBe("0,25");
    expect(fromMilli(1)).toBe("0.001");
  });
  it("steps by unit", () => {
    expect(quantityStep("g")).toBe(50);
    expect(quantityStep("мл")).toBe(50);
    expect(quantityStep("pcs")).toBe(1);
  });
});
