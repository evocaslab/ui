// Cuts a template into text and tags, and handles the white space around tags the way Jinja does with
// `trim_blocks`, `lstrip_blocks` and `keep_trailing_newline` on.

export type Piece =
  | { type: "text"; text: string }
  | {
      type: "output" | "statement";
      /** What is between the marks. */
      inner: string;
      /** Where the tag starts and where `inner` starts. */
      start: number;
      innerStart: number;
    }
  | { type: "unclosed"; open: string; start: number };

type Kind = "output" | "statement" | "comment";

const KINDS: Record<string, { kind: Kind; close: string }> = {
  "{{": { kind: "output", close: "}}" },
  "{%": { kind: "statement", close: "%}" },
  "{#": { kind: "comment", close: "#}" },
};

interface Tag {
  kind: Kind;
  start: number;
  end: number;
  /** "-" takes the white space away, "+" keeps it, "" is the setting's way. */
  left: string;
  right: string;
  innerStart: number;
  innerEnd: number;
}

/** Where a quoted text ends, or the end of the source. */
function afterString(source: string, at: number): number {
  const quote = source[at];
  for (let i = at + 1; i < source.length; i += 1) {
    if (source[i] === "\\") i += 1;
    else if (source[i] === quote) return i + 1;
  }
  return source.length;
}

/** Where the closing mark begins; -1 when there is none. A mark inside a quoted text does not close. */
function closeAt(source: string, from: number, { kind, close }: { kind: Kind; close: string }): number {
  if (kind === "comment") return source.indexOf(close, from);
  for (let i = from; i < source.length; ) {
    if (source.startsWith(close, i)) return i;
    i = source[i] === '"' || source[i] === "'" ? afterString(source, i) : i + 1;
  }
  return -1;
}

function readTag(source: string, start: number): Tag | undefined {
  const known = KINDS[source.slice(start, start + 2)];
  if (known === undefined) return undefined;
  const { kind } = known;
  const mark = source[start + 2] ?? "";
  // `{{+` is not Jinja: a plus there is a part of the expression, and refused with it.
  const left = mark === "-" || (mark === "+" && kind !== "output") ? mark : "";
  const innerStart = start + 2 + left.length;
  const found = closeAt(source, innerStart, known);
  if (found === -1) return undefined;
  const last = found > innerStart ? (source[found - 1] ?? "") : "";
  const right = last === "-" || (last === "+" && kind !== "output") ? last : "";
  return { kind, start, end: found + 2, left, right, innerStart, innerEnd: found - right.length };
}

/** The text before a tag without the white space the tag takes with it. */
function trimBefore(source: string, text: string, tag: Tag): string {
  if (tag.left === "-") return text.trimEnd();
  if (tag.left === "+" || tag.kind === "output") return text;
  const lineStart = source.lastIndexOf("\n", tag.start - 1) + 1;
  const indent = source.slice(lineStart, tag.start);
  return /^[^\S\n]*$/u.test(indent) && text.endsWith(indent) ? text.slice(0, text.length - indent.length) : text;
}

/** Where the text after a tag begins. */
function resumeAt(source: string, tag: Tag): number {
  if (tag.right === "-") return source.length - source.slice(tag.end).trimStart().length;
  if (tag.right === "+" || tag.kind === "output") return tag.end;
  return source[tag.end] === "\n" ? tag.end + 1 : tag.end;
}

const OPEN = /\{[{%#]/gu;

export function cut(source: string): Piece[] {
  const pieces: Piece[] = [];
  const text = (value: string): void => {
    if (value !== "") pieces.push({ type: "text", text: value });
  };
  let at = 0;
  for (;;) {
    OPEN.lastIndex = at;
    const found = OPEN.exec(source);
    if (found === null) break;
    const tag = readTag(source, found.index);
    if (tag === undefined) {
      text(source.slice(at, found.index));
      pieces.push({ type: "unclosed", open: found[0], start: found.index });
      return pieces;
    }
    text(trimBefore(source, source.slice(at, tag.start), tag));
    if (tag.kind !== "comment") pieces.push({ type: tag.kind, inner: source.slice(tag.innerStart, tag.innerEnd), start: tag.start, innerStart: tag.innerStart });
    at = resumeAt(source, tag);
  }
  text(source.slice(at));
  return pieces;
}
