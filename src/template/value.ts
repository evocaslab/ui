// Values: plain data, plus a wrapper for a number that is written with decimals.
import { Stop } from "./types";

/**
 * A number that is written with decimals. JavaScript cannot tell `3` from `3.0`: the wrapper can. It compares and
 * tests as its number.
 */
export class Decimal {
  readonly value: number;
  /** The places asked for by `decimals(n)` or `percent(n)`; without them the app's own. */
  readonly places: number | undefined;
  readonly percent: boolean;
  /** A whole number that went through a filter: it is still written as one that has no decimals of its own. */
  readonly whole: boolean;

  constructor(value: number, how: { places?: number | undefined; percent?: boolean; whole?: boolean } = {}) {
    this.value = value;
    this.places = how.places;
    this.percent = how.percent ?? false;
    this.whole = how.whole ?? false;
  }
}

export const decimal = (value: number): Decimal => new Decimal(value);

export interface Written {
  /** The number has decimals: a {@link Decimal}, or a number that is not whole. */
  decimal: boolean;
  places: number | undefined;
  /** The engine adds the `%` sign itself. */
  percent: boolean;
}

/** How an app writes a number, `none` (`null`) and a boolean. Text is printed as it is. */
export type Format = (value: number | boolean | null, how: Written) => string;

const usual = (value: number, how: Written): string => {
  if (how.places !== undefined) return value.toFixed(how.places);
  if (how.percent) return String(Number(value.toFixed(1)));
  return how.decimal ? String(Number(value.toFixed(2))) : String(value);
};

export const defaultFormat: Format = (value, how) => {
  if (value === null) return "–";
  return typeof value === "boolean" ? String(value) : usual(value, how);
};

export const plain = (value: unknown): unknown => (value instanceof Decimal ? value.value : value);

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) && !(value instanceof Decimal);
}

/** A field of the data: only an object's own, so `constructor` and the like give nothing. */
export const own = (value: unknown, key: string): unknown => (isRecord(value) && Object.hasOwn(value, key) ? value[key] : undefined);

export function truthy(value: unknown): boolean {
  const bare = plain(value);
  if (Array.isArray(bare)) return bare.length > 0;
  if (isRecord(bare)) return Object.keys(bare).length > 0;
  return Boolean(bare);
}

export function print(value: unknown, format: Format): string {
  if (value === undefined) return "";
  if (typeof value === "string") return value;
  if (value instanceof Decimal) {
    const written = format(value.value, { decimal: !value.whole, places: value.places, percent: value.percent });
    return value.percent ? `${written}%` : written;
  }
  if (typeof value === "number") return format(value, { decimal: !Number.isInteger(value), places: undefined, percent: false });
  if (value === null || typeof value === "boolean") return format(value, { decimal: false, places: undefined, percent: false });
  throw new Stop("type", Array.isArray(value) ? "list" : typeof value);
}

/** The value of `decimals(n)` or `percent(n)`: still a number, with how to write it. `none` stays `none`. */
export function shaped(name: "decimals" | "percent", value: unknown, places: unknown): unknown {
  if (value === null || value === undefined) return value;
  const bare = plain(value);
  if (typeof bare !== "number") throw new Stop("type", name);
  const before = value instanceof Decimal ? value : new Decimal(bare, { whole: Number.isInteger(bare) });
  return new Decimal(bare, { places: typeof places === "number" ? places : before.places, percent: name === "percent" || before.percent, whole: before.whole });
}

function order(left: unknown, right: unknown, op: string): number {
  if (typeof left === "number" && typeof right === "number") return left - right;
  if (typeof left === "string" && typeof right === "string") {
    if (left === right) return 0;
    return left < right ? -1 : 1;
  }
  throw new Stop("type", op);
}

export function compare(op: string, first: unknown, second: unknown): boolean {
  const left = plain(first);
  const right = plain(second);
  if (op === "==") return left === right;
  if (op === "!=") return left !== right;
  const by = order(left, right, op);
  if (op === "<") return by < 0;
  if (op === ">") return by > 0;
  return op === "<=" ? by <= 0 : by >= 0;
}
