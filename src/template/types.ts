// The shapes of the template language: mistakes, expressions and the parsed tree.

export type MistakeKey =
  /** A `{{`, `{%` or `{#` with no end. */
  | "unclosed"
  /** What is inside a tag cannot be read. */
  | "syntax"
  /** A part of Jinja this language leaves out. */
  | "unsupported"
  /** `for` or `if` without its end. */
  | "noEnd"
  /** `endfor`, `endif`, `else` or `elif` with nothing to end. */
  | "noStart"
  | "unknownFilter"
  /** A filter's argument is missing or wrong. */
  | "argument"
  /** A name that cannot be used here, such as `for total in items` over a field called `total`. */
  | "name"
  | "tooDeep"
  /** Rendering stopped: too many steps or too much text. */
  | "limit"
  /** Rendering stopped: a value cannot be used this way. */
  | "type";

export interface Place {
  /** From 1. */
  line: number;
  /** From 1. */
  column: number;
  /** In the text, from 0: where a cursor goes. */
  index: number;
}

export interface TemplateMistake extends Place {
  key: MistakeKey;
  /** The words of the template the mistake is about. */
  name: string;
}

export type Literal = string | number | boolean | null;

export type CompareOp = "==" | "!=" | "<" | ">" | "<=" | ">=";

export type Expr =
  | { type: "literal"; value: Literal; decimal: boolean }
  | { type: "path"; parts: string[]; place: Place }
  | { type: "filter"; name: string; of: Expr; args: Expr[]; place: Place }
  | { type: "not"; of: Expr }
  | { type: "and" | "or"; left: Expr; right: Expr }
  | { type: "compare"; op: CompareOp; left: Expr; right: Expr; place: Place }
  | { type: "defined"; of: Expr; negated: boolean };

export interface Branch {
  /** None for `else`. */
  test?: Expr;
  body: Node[];
}

export type Node =
  | { type: "text"; text: string }
  | { type: "output"; expr: Expr; place: Place }
  | { type: "for"; variable: string; list: Expr; body: Node[]; place: Place }
  | { type: "if"; branches: Branch[]; place: Place };

export interface Template {
  /** The text as read, with one kind of line break: the places count in it. */
  source: string;
  nodes: Node[];
  mistakes: TemplateMistake[];
}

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

/** Thrown inside the library only, to stop at the first thing that cannot go on. */
export class Stop extends Error {
  readonly key: MistakeKey;
  readonly word: string;
  readonly index: number | undefined;

  constructor(key: MistakeKey, word: string, index?: number) {
    super(`${key} ${word}`);
    this.key = key;
    this.word = word;
    this.index = index;
  }
}

/** The line and column of a place in a text. */
export function placeAt(source: string, index: number): Place {
  const before = source.slice(0, index);
  const lineStart = before.lastIndexOf("\n") + 1;
  return { line: before.split("\n").length, column: index - lineStart + 1, index };
}
