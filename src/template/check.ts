// What a template uses of the fields an app has, found without rendering: also in a branch that is not taken.
import { parse } from "./parse";
import type { ParseOptions } from "./parse";
import type { Expr, Node, Place, Template, TemplateMistake } from "./types";

/** A field an app offers. The name of a field of a list's item is `items[].name`. */
export interface TemplateFieldInfo {
  name: string;
  /** What people read. */
  title: string;
  /** The value now, for the list and for `empty`. */
  value?: unknown;
}

export interface UnknownField extends Place {
  /** With a loop's variable resolved: `items[].cuont`. */
  name: string;
  /** As written: `item.cuont`. */
  written: string;
  /** The nearest name there is, as it would be written at the same place. */
  meant?: string;
}

export interface TemplateCheck {
  /** Names of fields the template uses. */
  used: string[];
  unknown: UnknownField[];
  /** Used fields without a value now. */
  empty: string[];
  mistakes: TemplateMistake[];
}

interface Walk {
  fields: readonly TemplateFieldInfo[];
  used: Set<string>;
  unknown: UnknownField[];
  mistakes: TemplateMistake[];
}

/** A loop around a place: what its variable stands for; none when the list itself is unknown. */
type Loops = ReadonlyMap<string, string | undefined>;

interface Here {
  loops: Loops;
  /** Under `is defined`. */
  asked: boolean;
}

const LOOP_NAMES = ["loop.index", "loop.index0", "loop.first", "loop.last", "loop.length"];

const within = (field: string, name: string): boolean => field === name || field.startsWith(`${name}.`) || field.startsWith(`${name}[]`);
const known = (walk: Walk, name: string): boolean => walk.fields.some((field) => within(field.name, name));

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i];
    for (let j = 1; j <= b.length; j += 1) {
      next.push(Math.min((row[j] ?? 0) + 1, (next[j - 1] ?? 0) + 1, (row[j - 1] ?? 0) + (a[i - 1] === b[j - 1] ? 0 : 1)));
    }
    row = next;
  }
  return row[b.length] ?? 0;
}

/** A field's name as it is written here: with the variable of the loop over its list. */
function writtenHere(field: string, loops: Loops): string {
  for (const [variable, list] of [...loops].reverse()) {
    if (list !== undefined && field.startsWith(`${list}.`)) return `${variable}${field.slice(list.length)}`;
  }
  return field;
}

function nearest(walk: Walk, written: string, loops: Loops): string | undefined {
  const names = [...walk.fields.map((field) => writtenHere(field.name, loops)).filter((name) => !name.includes("[]"))];
  const far = names.map((name) => ({ name, by: distance(written.toLowerCase(), name.toLowerCase()) })).sort((a, b) => a.by - b.by)[0];
  return far !== undefined && far.by <= Math.max(1, Math.floor(written.length / 3)) ? far.name : undefined;
}

/** The field a path means here, or none inside a loop over an unknown list, which is reported once already. */
function resolve(parts: readonly string[], loops: Loops): string | undefined {
  const [first = "", ...rest] = parts;
  if (!loops.has(first)) return parts.join(".");
  const list = loops.get(first);
  return list === undefined ? undefined : [list, ...rest].join(".");
}

function path(walk: Walk, { loops, asked }: Here, expr: Extract<Expr, { type: "path" }>): string | undefined {
  const written = expr.parts.join(".");
  if (expr.parts[0] === "loop" && loops.size > 0) {
    if (!LOOP_NAMES.includes(written)) walk.mistakes.push({ key: "unsupported", name: written, ...expr.place });
    return undefined;
  }
  const name = resolve(expr.parts, loops);
  if (name === undefined) return undefined;
  if (known(walk, name)) {
    walk.used.add(name);
    return name;
  }
  // `is defined` asks whether there is such a value: not having it is then no mistake.
  if (!asked) {
    const meant = nearest(walk, written, loops);
    walk.unknown.push({ name, written, ...(meant === undefined ? {} : { meant }), ...expr.place });
  }
  return undefined;
}

function visit(walk: Walk, here: Here, expr: Expr): string | undefined {
  switch (expr.type) {
    case "path":
      return path(walk, here, expr);
    case "filter":
      return visit(walk, here, expr.of);
    case "not":
      visit(walk, here, expr.of);
      return undefined;
    case "defined":
      visit(walk, { ...here, asked: true }, expr.of);
      return undefined;
    case "and":
    case "or":
    case "compare":
      visit(walk, here, expr.left);
      visit(walk, here, expr.right);
      return undefined;
    default:
      return undefined;
  }
}

function forNode(walk: Walk, loops: Loops, node: Extract<Node, { type: "for" }>): void {
  const list = visit(walk, { loops, asked: false }, node.list);
  // A loop's name must not hide a field the app has.
  if (walk.fields.some((field) => within(field.name, node.variable))) walk.mistakes.push({ key: "name", name: node.variable, ...node.place });
  const inner = new Map(loops);
  inner.delete(node.variable);
  inner.set(node.variable, list === undefined ? undefined : `${list}[]`);
  nodes(walk, inner, node.body);
}

function nodes(walk: Walk, loops: Loops, list: readonly Node[]): void {
  for (const node of list) {
    if (node.type === "output") visit(walk, { loops, asked: false }, node.expr);
    else if (node.type === "for") forNode(walk, loops, node);
    else if (node.type === "if") {
      for (const branch of node.branches) {
        if (branch.test !== undefined) visit(walk, { loops, asked: false }, branch.test);
        nodes(walk, loops, branch.body);
      }
    }
  }
}

const blank = (value: unknown): boolean => value === undefined || value === null || value === "";

export function check(template: string | Template, fields: readonly TemplateFieldInfo[], options: ParseOptions = {}): TemplateCheck {
  const parsed = typeof template === "string" ? parse(template, options) : template;
  const walk: Walk = { fields, used: new Set(), unknown: [], mistakes: [...parsed.mistakes] };
  nodes(walk, new Map(), parsed.nodes);
  const used = [...walk.used].filter((name) => fields.some((field) => field.name === name));
  const empty = used.filter((name) => fields.some((field) => field.name === name && "value" in field && blank(field.value)));
  return { used, unknown: walk.unknown, empty, mistakes: walk.mistakes.sort((a, b) => a.index - b.index) };
}
