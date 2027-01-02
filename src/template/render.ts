// Text from a template and plain data. No code is made from text, no function of the data is called, and both the
// steps and the length of the result are bounded, so a template typed by a person cannot run for ever.
import { parse } from "./parse";
import type { ParseOptions } from "./parse";
import { placeAt, Stop } from "./types";
import type { Expr, Node, Template, TemplateMistake } from "./types";
import { compare, Decimal, defaultFormat, isRecord, own, plain, print, shaped, truthy } from "./value";
import type { Format } from "./value";

export type Filter = (value: unknown, ...args: unknown[]) => unknown;

export interface RenderOptions {
  format?: Format;
  /** Filters of the app's own, by name. `decimals` and `percent` are always there. */
  filters?: Readonly<Record<string, Filter>>;
  /** Default 100,000. */
  maxSteps?: number;
  /** Characters of the result. Default 1,000,000. */
  maxLength?: number;
}

export type Rendered = { text: string } | { mistakes: TemplateMistake[] };

interface Run {
  data: unknown;
  format: Format;
  filters: Readonly<Record<string, Filter>>;
  steps: number;
  maxSteps: number;
  length: number;
  maxLength: number;
  out: string[];
}

/** The names of the loops around a place, the nearest first. */
type Scope = ReadonlyMap<string, unknown>;

function member(value: unknown, key: string): unknown {
  // Jinja refuses the field of a value that is not there; the field of anything else it does not have is not there.
  if (value === undefined) throw new Stop("type", key);
  return own(value, key);
}

function lookup(run: Run, scope: Scope, parts: readonly string[]): unknown {
  const [first = "", ...rest] = parts;
  const start = scope.has(first) ? scope.get(first) : own(run.data, first);
  return rest.reduce<unknown>(member, start);
}

function filtered(run: Run, scope: Scope, expr: Extract<Expr, { type: "filter" }>): unknown {
  const value = evaluate(run, scope, expr.of);
  const args = expr.args.map((arg) => plain(evaluate(run, scope, arg)));
  if (expr.name === "decimals" || expr.name === "percent") return shaped(expr.name, value, args[0]);
  const filter = Object.hasOwn(run.filters, expr.name) ? run.filters[expr.name] : undefined;
  if (filter === undefined) throw new Stop("unknownFilter", expr.name, expr.place.index);
  return filter(value, ...args);
}

function evaluate(run: Run, scope: Scope, expr: Expr): unknown {
  switch (expr.type) {
    case "literal":
      return expr.decimal && typeof expr.value === "number" ? new Decimal(expr.value) : expr.value;
    case "path":
      return lookup(run, scope, expr.parts);
    case "filter":
      return filtered(run, scope, expr);
    case "not":
      return !truthy(evaluate(run, scope, expr.of));
    case "defined":
      return (evaluate(run, scope, expr.of) !== undefined) !== expr.negated;
    case "compare":
      return compare(expr.op, evaluate(run, scope, expr.left), evaluate(run, scope, expr.right));
    default: {
      // As in Jinja, `and` and `or` give one of their two values, not a boolean.
      const left = evaluate(run, scope, expr.left);
      return truthy(left) === (expr.type === "or") ? left : evaluate(run, scope, expr.right);
    }
  }
}

function step(run: Run): void {
  run.steps += 1;
  if (run.steps > run.maxSteps) throw new Stop("limit", "steps");
}

function write(run: Run, text: string): void {
  run.length += text.length;
  if (run.length > run.maxLength) throw new Stop("limit", "length");
  run.out.push(text);
}

function repeat(run: Run, scope: Scope, node: Extract<Node, { type: "for" }>): void {
  const list = evaluate(run, scope, node.list);
  if (list === undefined || list === null) return;
  if (!Array.isArray(list)) throw new Stop("type", "for", node.place.index);
  const { length } = list;
  list.forEach((item: unknown, i) => {
    step(run);
    const loop = { index: i + 1, index0: i, first: i === 0, last: i === length - 1, length };
    walk(run, new Map([...scope, ["loop", loop], [node.variable, item]]), node.body);
  });
}

function one(run: Run, scope: Scope, node: Node): void {
  switch (node.type) {
    case "text":
      write(run, node.text);
      return;
    case "output":
      write(run, print(evaluate(run, scope, node.expr), run.format));
      return;
    case "for":
      repeat(run, scope, node);
      return;
    case "if": {
      const branch = node.branches.find(({ test }) => test === undefined || truthy(evaluate(run, scope, test)));
      if (branch !== undefined) walk(run, scope, branch.body);
    }
  }
}

function walk(run: Run, scope: Scope, nodes: readonly Node[]): void {
  for (const node of nodes) {
    step(run);
    try {
      one(run, scope, node);
    } catch (error) {
      // The place of the nearest tag, for a mistake that has none of its own.
      if (error instanceof Stop && error.index === undefined && node.type !== "text") throw new Stop(error.key, error.word, node.place.index);
      throw error;
    }
  }
}

function runOf(data: unknown, options: RenderOptions): Run {
  return {
    data: isRecord(data) ? data : {},
    format: options.format ?? defaultFormat,
    filters: options.filters ?? {},
    steps: 0,
    maxSteps: options.maxSteps ?? 100_000,
    length: 0,
    maxLength: options.maxLength ?? 1_000_000,
    out: [],
  };
}

/** Renders a template, or says what is wrong with it. It does not throw for anything a template or data can say. */
export function render(template: string | Template, data: unknown, options: RenderOptions & ParseOptions = {}): Rendered {
  const parsed = typeof template === "string" ? parse(template, { filters: Object.keys(options.filters ?? {}) }) : template;
  if (parsed.mistakes.length > 0) return { mistakes: parsed.mistakes };
  const run = runOf(data, options);
  try {
    walk(run, new Map(), parsed.nodes);
  } catch (error) {
    if (!(error instanceof Stop)) throw error;
    return { mistakes: [{ key: error.key, name: error.word, ...placeAt(parsed.source, error.index ?? 0) }] };
  }
  return { text: run.out.join("") };
}
