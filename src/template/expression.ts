// The expressions inside a tag: names, literals, filters, comparisons, `is defined`, `and`, `or` and `not`, with
// Jinja's precedence. Anything else is refused, never guessed.
import { placeAt, Stop } from "./types";
import type { CompareOp, Expr, Place } from "./types";

export interface Token {
  type: "name" | "number" | "string" | "mark";
  /** As written; for a string, its value. */
  text: string;
  /** In the whole template. */
  index: number;
}

const TOKEN = /(\s+)|([A-Za-z_]\w*)|(\d+(?:\.\d+)?)|("(?:[^"\\]|\\[\s\S])*"|'(?:[^'\\]|\\[\s\S])*')|(==|!=|<=|>=|[<>|(),.])/uy;

/** More words than this in one tag is not a template a person wrote; it also bounds how deep evaluation goes. */
const MOST_TOKENS = 200;

const ESCAPES: Record<string, string> = { n: "\n", t: "\t", "\\": "\\", '"': '"', "'": "'" };

function unquote(written: string, index: number): string {
  return written.slice(1, -1).replace(/\\([\s\S])/gu, (whole, char: string) => {
    const value = ESCAPES[char];
    if (value === undefined) throw new Stop("unsupported", whole, index);
    return value;
  });
}

function tokenOf(match: RegExpExecArray, index: number): Token | undefined {
  const [written, space, name, number, string] = match;
  if (space !== undefined) return undefined;
  if (name !== undefined) return { type: "name", text: written, index };
  if (number !== undefined) return { type: "number", text: written, index };
  if (string !== undefined) return { type: "string", text: unquote(written, index), index };
  return { type: "mark", text: written, index };
}

export function tokenize(inner: string, offset: number): Token[] {
  const tokens: Token[] = [];
  for (let at = 0; at < inner.length; at = TOKEN.lastIndex) {
    TOKEN.lastIndex = at;
    const match = TOKEN.exec(inner);
    if (match === null) throw new Stop("unsupported", inner[at] ?? "", offset + at);
    const token = tokenOf(match, offset + at);
    if (token !== undefined) tokens.push(token);
    if (tokens.length > MOST_TOKENS) throw new Stop("tooDeep", "", offset);
  }
  return tokens;
}

const COMPARE: readonly string[] = ["==", "!=", "<", ">", "<=", ">="];
const LITERALS: Record<string, boolean | null> = { true: true, True: true, false: false, False: false, none: null, None: null };
/** Words that are never a field's name. */
export const RESERVED: readonly string[] = ["and", "or", "not", "is", "in", "if", "else", "for", ...Object.keys(LITERALS)];

/** The filters every app has, with how many arguments they take. */
const OWN_FILTERS: Record<string, { least: number; most: number }> = { decimals: { least: 1, most: 1 }, percent: { least: 0, most: 1 } };
const MOST_PLACES = 8;

export interface Reading {
  source: string;
  tokens: Token[];
  /** Where the tag starts: the place of a mistake at the end of it. */
  end: number;
  at: number;
  /** The names of the filters the app adds. */
  filters: readonly string[];
}

const peek = (reading: Reading): Token | undefined => reading.tokens[reading.at];

export function take(reading: Reading): Token {
  const token = reading.tokens[reading.at];
  if (token === undefined) throw new Stop("syntax", "", reading.end);
  reading.at += 1;
  return token;
}

/** Takes the next word when it is this one. */
export function accept(reading: Reading, text: string): boolean {
  const token = peek(reading);
  if (token === undefined || token.type === "string" || token.text !== text) return false;
  reading.at += 1;
  return true;
}

const place = (reading: Reading, token: Token): Place => placeAt(reading.source, token.index);

function literal(token: Token): Expr | undefined {
  if (token.type === "string") return { type: "literal", value: token.text, decimal: false };
  if (token.type === "number") return { type: "literal", value: Number(token.text), decimal: token.text.includes(".") };
  const value = Object.hasOwn(LITERALS, token.text) ? LITERALS[token.text] : undefined;
  return value === undefined ? undefined : { type: "literal", value, decimal: false };
}

function path(reading: Reading, first: Token): Expr {
  const parts = [first.text];
  while (accept(reading, ".")) {
    const next = take(reading);
    if (next.type !== "name") throw new Stop("syntax", next.text, next.index);
    parts.push(next.text);
  }
  const after = peek(reading);
  if (after?.text === "(" && after.type === "mark") throw new Stop("unsupported", `${parts.join(".")}()`, first.index);
  return { type: "path", parts, place: place(reading, first) };
}

function primary(reading: Reading): Expr {
  const token = take(reading);
  const fixed = literal(token);
  if (fixed !== undefined) return fixed;
  if (token.type !== "name" || RESERVED.includes(token.text)) throw new Stop("syntax", token.text, token.index);
  return path(reading, token);
}

function filterArgs(reading: Reading): Expr[] {
  const args: Expr[] = [];
  if (!accept(reading, "(")) return args;
  while (!accept(reading, ")")) {
    if (args.length > 0 && !accept(reading, ",")) {
      const next = take(reading);
      throw new Stop("syntax", next.text, next.index);
    }
    const token = take(reading);
    const value = literal(token);
    if (value === undefined) throw new Stop("argument", token.text, token.index);
    args.push(value);
  }
  return args;
}

/** `decimals(n)` and `percent(n)`: a whole number of places, checked before anything is rendered. */
function checkOwn(name: Token, args: readonly Expr[]): void {
  const own = OWN_FILTERS[name.text];
  if (own === undefined) return;
  const places = (arg: Expr): boolean => arg.type === "literal" && !arg.decimal && typeof arg.value === "number" && arg.value <= MOST_PLACES;
  if (args.length < own.least || args.length > own.most || !args.every(places)) throw new Stop("argument", name.text, name.index);
}

function filtered(reading: Reading): Expr {
  let of = primary(reading);
  while (accept(reading, "|")) {
    const name = take(reading);
    if (name.type !== "name") throw new Stop("syntax", name.text, name.index);
    if (!Object.hasOwn(OWN_FILTERS, name.text) && !reading.filters.includes(name.text)) throw new Stop("unknownFilter", name.text, name.index);
    const args = filterArgs(reading);
    checkOwn(name, args);
    of = { type: "filter", name: name.text, of, args, place: place(reading, name) };
  }
  return of;
}

function tested(reading: Reading): Expr {
  const of = filtered(reading);
  if (!accept(reading, "is")) return of;
  const negated = accept(reading, "not");
  const test = take(reading);
  if (test.text !== "defined") throw new Stop("unsupported", `is ${test.text}`, test.index);
  return { type: "defined", of, negated };
}

function compared(reading: Reading): Expr {
  const left = tested(reading);
  const op = peek(reading);
  if (op?.type !== "mark" || !COMPARE.includes(op.text)) return left;
  reading.at += 1;
  const right = tested(reading);
  const chained = peek(reading);
  if (chained?.type === "mark" && COMPARE.includes(chained.text)) throw new Stop("unsupported", chained.text, chained.index);
  return { type: "compare", op: op.text as CompareOp, left, right, place: place(reading, op) };
}

function negation(reading: Reading): Expr {
  return accept(reading, "not") ? { type: "not", of: negation(reading) } : compared(reading);
}

function conjunction(reading: Reading): Expr {
  let left = negation(reading);
  while (accept(reading, "and")) left = { type: "and", left, right: negation(reading) };
  return left;
}

export function expression(reading: Reading): Expr {
  let left = conjunction(reading);
  while (accept(reading, "or")) left = { type: "or", left, right: conjunction(reading) };
  return left;
}

/** Nothing may follow what was read. */
export function done(reading: Reading): void {
  const rest = peek(reading);
  if (rest !== undefined) throw new Stop("unsupported", rest.text, rest.index);
}
