/** Text and steps of a plain number field (`UiNumberField`). Pure helpers; no Vue. */

export type NumberParse =
  | { readonly kind: "empty" }
  /** `places` is the number of decimal places, trailing zeros aside. */
  | { readonly kind: "ok"; readonly value: number; readonly places: number }
  | { readonly kind: "invalid" };

const NUMBER = /^-?(?:\d+(?:\.\d*)?|\.\d+)$/u;

function places(text: string): number {
  const dot = text.indexOf(".");
  return dot === -1 ? 0 : text.slice(dot + 1).replace(/0+$/u, "").length;
}

/** Parse text typed with a comma or a dot. Empty (after trimming) is `empty`; anything else that is not a number is `invalid`. */
export function parseNumber(text: string): NumberParse {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") return { kind: "empty" };
  if (!NUMBER.test(trimmed)) return { kind: "invalid" };
  // `+ 0` turns -0 into 0.
  const value = Number(trimmed) + 0;
  return Math.abs(value) <= Number.MAX_SAFE_INTEGER ? { kind: "ok", value, places: places(trimmed) } : { kind: "invalid" };
}

/** Plain digits (no grouping, no exponent) with the given decimal mark. */
export function formatNumber(value: number, separator: "." | "," = "."): string {
  const plain = String(value);
  const digits = plain.includes("e") ? value.toLocaleString("en-US", { useGrouping: false, maximumFractionDigits: 20 }) : plain;
  return digits.replace(".", separator);
}

/** `count` steps from `from` (0 when empty), inside `min`..`max`, rounded to the places of the step and the start. */
export function stepNumber(
  from: number | null,
  count: number,
  limits: { readonly step: number; readonly min?: number | undefined; readonly max?: number | undefined; readonly decimals?: number | undefined },
): number {
  const base = from ?? 0;
  const precision = Math.min(limits.decimals ?? 15, Math.max(places(formatNumber(base)), places(formatNumber(limits.step))), 15);
  const next = Number((base + count * limits.step).toFixed(precision));
  return Math.min(limits.max ?? Number.MAX_SAFE_INTEGER, Math.max(limits.min ?? -Number.MAX_SAFE_INTEGER, next));
}
