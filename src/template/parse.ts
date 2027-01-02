// A template as a tree: text, values, `for` and `if`. Every mistake is collected with its place, and reading goes on.
import { accept, done, expression, RESERVED, take, tokenize } from "./expression";
import type { Reading, Token } from "./expression";
import { cut } from "./tags";
import type { Piece } from "./tags";
import { placeAt, Stop } from "./types";
import type { Branch, MistakeKey, Node, Template, TemplateMistake } from "./types";

export interface ParseOptions {
  /** The names of the filters the app adds to `decimals` and `percent`. */
  filters?: readonly string[];
}

/** Blocks inside blocks, at most: also what bounds the recursion of rendering. */
const MOST_DEEP = 32;

interface Open {
  word: "for" | "if";
  start: number;
  /** Where nodes go now. */
  body: Node[];
  branches?: Branch[];
}

interface Parser {
  source: string;
  filters: readonly string[];
  nodes: Node[];
  open: Open[];
  mistakes: TemplateMistake[];
}

type Statement = Extract<Piece, { type: "statement" | "output" }>;

const put = (parser: Parser, node: Node): void => {
  (parser.open.at(-1)?.body ?? parser.nodes).push(node);
};

function mistake(parser: Parser, { key, name }: { key: MistakeKey; name: string }, index: number): void {
  parser.mistakes.push({ key, name, ...placeAt(parser.source, index) });
}

function readingOf(parser: Parser, piece: Statement): Reading {
  return { source: parser.source, tokens: tokenize(piece.inner, piece.innerStart), end: piece.start, at: 0, filters: parser.filters };
}

/** A block with a mistake in its first tag is still a block: its end tag must not be reported as well. */
function openBlock(parser: Parser, { word, start }: Pick<Open, "word" | "start">, read: () => void): void {
  if (parser.open.length >= MOST_DEEP) throw new Stop("tooDeep", word, start);
  const before = parser.open.length;
  try {
    read();
  } catch (error) {
    if (parser.open.length === before) parser.open.push({ word, start, body: [] });
    throw error;
  }
}

function openFor(parser: Parser, reading: Reading, start: number): void {
  const variable = take(reading);
  if (variable.type !== "name" || variable.text === "loop" || RESERVED.includes(variable.text)) throw new Stop("name", variable.text, variable.index);
  if (!accept(reading, "in")) throw new Stop("syntax", "for", start);
  const list = expression(reading);
  done(reading);
  const node: Node = { type: "for", variable: variable.text, list, body: [], place: placeAt(parser.source, start) };
  put(parser, node);
  parser.open.push({ word: "for", start, body: node.body });
}

function openIf(parser: Parser, reading: Reading, start: number): void {
  const test = expression(reading);
  done(reading);
  const branch: Branch = { test, body: [] };
  const branches = [branch];
  put(parser, { type: "if", branches, place: placeAt(parser.source, start) });
  parser.open.push({ word: "if", start, body: branch.body, branches });
}

/** `elif` and `else`: the next branch of the `if` that is open. */
function nextBranch(parser: Parser, reading: Reading, word: Token): void {
  const top = parser.open.at(-1);
  if (top?.word === "for" && word.text === "else") throw new Stop("unsupported", "for ... else", word.index);
  // After `else` nothing but `endif` may follow.
  if (top?.word !== "if" || (top.branches !== undefined && top.branches.at(-1)?.test === undefined)) throw new Stop("noStart", word.text, word.index);
  const branch: Branch = word.text === "elif" ? { test: expression(reading), body: [] } : { body: [] };
  done(reading);
  top.branches?.push(branch);
  top.body = branch.body;
}

function close(parser: Parser, reading: Reading, word: Token): void {
  if (parser.open.at(-1)?.word !== word.text.slice(3)) throw new Stop("noStart", word.text, word.index);
  parser.open.pop();
  done(reading);
}

/** A tag that cannot even be read still opens or ends its block: the other end must not be reported as well. */
function readingOfTag(parser: Parser, piece: Statement): Reading {
  try {
    return readingOf(parser, piece);
  } catch (error) {
    const word = /^\s*(for|if|endfor|endif)\b/u.exec(piece.inner)?.[1];
    if (word === "for" || word === "if") parser.open.push({ word, start: piece.start, body: [] });
    else if (word !== undefined && parser.open.at(-1)?.word === word.slice(3)) parser.open.pop();
    throw error;
  }
}

function statement(parser: Parser, piece: Statement): void {
  const reading = readingOfTag(parser, piece);
  const word = take(reading);
  switch (word.text) {
    case "for":
      openBlock(parser, { word: "for", start: piece.start }, () => openFor(parser, reading, piece.start));
      return;
    case "if":
      openBlock(parser, { word: "if", start: piece.start }, () => openIf(parser, reading, piece.start));
      return;
    case "elif":
    case "else":
      nextBranch(parser, reading, word);
      return;
    case "endfor":
    case "endif":
      close(parser, reading, word);
      return;
    default:
      throw new Stop("unsupported", word.text, word.index);
  }
}

function output(parser: Parser, piece: Statement): void {
  const reading = readingOf(parser, piece);
  const expr = expression(reading);
  done(reading);
  put(parser, { type: "output", expr, place: placeAt(parser.source, piece.start) });
}

function add(parser: Parser, piece: Piece): void {
  if (piece.type === "text") put(parser, { type: "text", text: piece.text });
  else if (piece.type === "unclosed") mistake(parser, { key: "unclosed", name: piece.open }, piece.start);
  else if (piece.type === "statement") statement(parser, piece);
  else output(parser, piece);
}

/** Line breaks as Jinja takes them: places in a mistake count in this text. */
export const normalize = (source: string): string => source.replace(/\r\n?/gu, "\n");

export function parse(text: string, options: ParseOptions = {}): Template {
  const source = normalize(text);
  const parser: Parser = { source, filters: options.filters ?? [], nodes: [], open: [], mistakes: [] };
  for (const piece of cut(source)) {
    try {
      add(parser, piece);
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
      mistake(parser, { key: error.key, name: error.word }, error.index ?? 0);
      if (error.key === "tooDeep") return { source, nodes: parser.nodes, mistakes: parser.mistakes };
    }
  }
  // A tag with no end has swallowed the rest of the text, the end tags with it.
  if (!parser.mistakes.some((found) => found.key === "unclosed")) {
    for (const open of parser.open) mistake(parser, { key: "noEnd", name: open.word }, open.start);
  }
  return { source, nodes: parser.nodes, mistakes: parser.mistakes };
}
