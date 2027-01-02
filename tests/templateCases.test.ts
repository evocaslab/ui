// src/template/cases.json, run by our engine and by MiniJinja: "it is Jinja" is checked, not claimed. A case with
// `numbers` is the recorded output of the first consumer's present message code, on invented data: `numbers` and
// `layout` are that app's way of writing numbers and of padding lines, and `dropLastBreak` its rule for a template that
// ends with a loop. A case with `ownRule` is Jinja that this language leaves out on purpose.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { Environment } from "minijinja-js";

import { decimal, defaultFormat, LAYOUT_MARKS, layOut, render } from "../src/template";
import type { Format, LayoutOptions, Written } from "../src/template";

interface NumberStyle {
  decimals: number;
  fixed: boolean;
  mark: string;
  thousands: string;
}

interface Case {
  name: string;
  template: string;
  data: Record<string, unknown>;
  text?: string;
  refused?: true;
  ownRule?: true;
  numbers?: NumberStyle;
  layout?: LayoutOptions;
  dropLastBreak?: true;
}

const cases = JSON.parse(readFileSync(resolve(process.cwd(), "src/template/cases.json"), "utf8")) as Case[];

/** Half away from zero on the digits people see. */
function rounded(value: number, places: number): string {
  const shifted = Math.round(Number(`${String(Math.abs(value))}e${String(places)}`));
  return Number(`${String(shifted)}e-${String(places)}`).toFixed(places);
}

function styled(value: number, style: NumberStyle, places: number): string {
  const [whole = "0", part = ""] = rounded(value, places).split(".");
  const grouped = style.thousands === "" ? whole : whole.replace(/\B(?=(?:\d{3})+$)/gu, style.thousands);
  const rest = style.fixed ? part : part.replace(/0+$/u, "");
  const digits = rest === "" ? grouped : `${grouped}${style.mark}${rest}`;
  return value < 0 && /[1-9]/u.test(digits) ? `-${digits}` : digits;
}

const placesOf = (style: NumberStyle, how: Written): number => {
  if (!how.decimal) return 0;
  return how.places ?? (how.percent ? Math.min(1, style.decimals) : style.decimals);
};

const formatOf = ({ numbers }: Case): Format =>
  numbers === undefined ? defaultFormat : (value, how) => (typeof value === "number" ? styled(value, numbers, placesOf(numbers, how)) : defaultFormat(value, how));

/** `{ "$decimal": 3 }` is a number that is written with decimals. */
function revive(value: unknown, wrap: (n: number) => unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => revive(item, wrap));
  if (typeof value !== "object" || value === null) return value;
  if ("$decimal" in value) return wrap(value.$decimal as number);
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, revive(item, wrap)]));
}

const marks = (spec: Case): Record<string, string> => (spec.layout === undefined ? {} : { ...LAYOUT_MARKS });

function finish(spec: Case, rendered: string): string {
  if (spec.layout === undefined) return rendered;
  const laid = layOut(rendered, spec.layout);
  return spec.dropLastBreak ? laid.replace(/\n$/u, "") : laid;
}

/** MiniJinja with the settings the language fixes, and with numbers written by the same function. */
function miniJinja(spec: Case): string {
  const format = formatOf(spec);
  const env = new Environment();
  env.trimBlocks = true;
  env.lstripBlocks = true;
  env.keepTrailingNewline = true;
  env.fuel = 1_000_000;
  env.setAutoEscapeCallback(() => false);
  // JavaScript has one kind of number, so a whole number with decimals travels in an object.
  const data = revive(spec.data, (n) => (spec.numbers !== undefined && Number.isInteger(n) ? { $whole: n } : n));
  const write = (value: unknown, places?: number, percent = false): string | undefined => {
    const carried = value instanceof Map ? (value.get("$whole") as unknown) : (value as { $whole?: unknown } | null | undefined)?.$whole;
    const bare = typeof carried === "number" ? carried : value;
    if (bare === null) return format(null, { decimal: false, places: undefined, percent: false });
    if (typeof bare !== "number" && typeof bare !== "boolean") return undefined;
    const how = { decimal: typeof carried === "number" || !Number.isInteger(bare), places, percent };
    return `${format(bare, how)}${percent ? "%" : ""}`;
  };
  env.setFinalizer((value) => write(value));
  env.addFilter("decimals", (value, places: number) => (value === null ? null : write(value, places)));
  env.addFilter("percent", (value, places?: number) => (value === null ? null : write(value, places, true)));
  return env.renderStr(spec.template, { ...(data as object), ...marks(spec) });
}

const ours = (spec: Case) => render(spec.template, { ...(revive(spec.data, decimal) as object), ...marks(spec) }, { format: formatOf(spec) });

describe("the template cases", () => {
  it("cover the recorded output, the language and what is refused", () => {
    expect(cases.length).toBeGreaterThanOrEqual(60);
    expect(cases.filter((spec) => spec.numbers !== undefined).length).toBeGreaterThanOrEqual(30);
    expect(cases.filter((spec) => spec.refused).length).toBeGreaterThanOrEqual(15);
    expect(new Set(cases.map((spec) => spec.name)).size).toBe(cases.length);
  });

  it.each(cases.filter((spec) => !spec.refused))("$name", (spec) => {
    const result = ours(spec);
    expect(result).toHaveProperty("text");
    expect(finish(spec, "text" in result ? result.text : "")).toBe(spec.text);
    expect(finish(spec, miniJinja(spec))).toBe(spec.text);
  });

  it.each(cases.filter((spec) => spec.refused))("refuses $name", (spec) => {
    expect(ours(spec)).toHaveProperty("mistakes");
    if (!spec.ownRule) expect(() => miniJinja(spec)).toThrow();
  });
});
