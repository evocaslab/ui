/**
 * Quantities typed as decimals (`1,5`, `0.25`) and kept as integer thousandths, so `0.1 + 0.2` stays `0.3`.
 * Pure helpers; no Vue.
 */

export type QuantityParse =
  | { readonly kind: "empty" }
  | { readonly kind: "ok"; readonly milli: number }
  | { readonly kind: "invalid" };

const QUANTITY = /^(\d+)(?:\.(\d{1,3}))?$/u;

/** Parse text typed with a comma or a dot. Empty (after trimming) is `empty` ("by eye"); more than three decimals, a sign or letters are `invalid`. */
export function parseQuantity(text: string): QuantityParse {
  const trimmed = text.trim().replace(",", ".");
  if (trimmed === "") {
    return { kind: "empty" };
  }
  const match = QUANTITY.exec(trimmed);
  if (match === null) {
    return { kind: "invalid" };
  }
  const milli = Number(match[1]) * 1000 + Number((match[2] ?? "").padEnd(3, "0"));
  return Number.isSafeInteger(milli) ? { kind: "ok", milli } : { kind: "invalid" };
}

/** Integer thousandths for text, or `null` when it is empty or invalid. */
export function toMilli(text: string): number | null {
  const parsed = parseQuantity(text);
  return parsed.kind === "ok" ? parsed.milli : null;
}

/** Text for integer thousandths without trailing zeros: `1500` → `1.5`; `separator` `","` gives `1,5`. */
export function fromMilli(milli: number, separator: "." | "," = "."): string {
  // The sign is written apart: the whole part of -0.5 is 0, which has none.
  const sign = milli < 0 ? "-" : "";
  const whole = Math.trunc(Math.abs(milli) / 1000);
  const fraction = (Math.abs(milli) % 1000).toString().padStart(3, "0").replace(/0+$/u, "");
  return fraction === "" ? `${sign}${whole.toString()}` : `${sign}${whole.toString()}${separator}${fraction}`;
}

const COARSE_UNITS: ReadonlySet<string> = new Set(["g", "ml", "г", "мл"]);

/** Step of a quantity field in the unit itself: 50 for grams and millilitres, 1 for anything else (pieces). */
export function quantityStep(unit: string): number {
  return COARSE_UNITS.has(unit.trim().toLowerCase()) ? 50 : 1;
}
