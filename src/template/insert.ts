// What to write at a place for a field chosen from a list: the field of a list's item needs a loop around it.
import { accept, expression, take, tokenize } from "./expression";
import { cut } from "./tags";
import type { Piece } from "./tags";
import { Stop } from "./types";

interface Loop {
  variable: string;
  /** The list, with the loops around it resolved; empty for an `if`, which only has to be closed. */
  list: string;
}

const resolve = (parts: readonly string[], open: readonly Loop[]): string => {
  const [first = "", ...rest] = parts;
  const loop = [...open].reverse().find((known) => known.variable === first);
  return [loop === undefined ? first : `${loop.list}[]`, ...rest].join(".");
};

function follow(open: Loop[], source: string, piece: Extract<Piece, { type: "statement" | "output" }>): void {
  const reading = { source, tokens: tokenize(piece.inner, piece.innerStart), end: piece.start, at: 0, filters: [] };
  const word = take(reading).text;
  if (word === "endfor" || word === "endif") open.pop();
  else if (word === "if") open.push({ variable: "", list: "" });
  else if (word === "for") {
    const variable = take(reading).text;
    accept(reading, "in");
    const list = expression(reading);
    open.push({ variable, list: list.type === "path" ? resolve(list.parts, open) : "" });
  }
}

/** The loops around a place. A tag that cannot be read is passed over. */
function loopsAt(source: string, at: number): Loop[] {
  const open: Loop[] = [];
  for (const piece of cut(source.slice(0, at))) {
    if (piece.type !== "statement") continue;
    try {
      follow(open, source, piece);
    } catch (error) {
      if (!(error instanceof Stop)) throw error;
    }
  }
  return open;
}

const singular = (list: string): string => {
  const last = list.split(".").at(-1) ?? "";
  return last.length > 1 && last.endsWith("s") ? last.slice(0, -1) : "item";
};

/** The text to put at `at` for the field `name`: `{{ name }}`, inside the loops its lists need. */
export function insertionFor(template: string, at: number, name: string): string {
  const open = loopsAt(template, at);
  const parts = name.split("[]");
  const last = parts.pop() ?? "";
  const added: string[] = [];
  let list = "";
  let variable = "";
  for (const part of parts) {
    list = list === "" ? part : `${list}[]${part}`;
    const around = [...open].reverse().find((loop) => loop.list === list);
    const over = `${variable === "" ? "" : variable}${part}`;
    variable = around?.variable ?? singular(list);
    if (around === undefined) added.push(`{% for ${variable} in ${over} %}`);
  }
  const value = `{{ ${variable}${last} }}`;
  if (added.length === 0) return value;
  const lead = at === 0 || template[at - 1] === "\n" ? "" : "\n";
  return `${lead}${[...added, value, ...added.map(() => "{% endfor %}")].join("\n")}\n`;
}
