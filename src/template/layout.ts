// Lines that are centred or padded to one width. A template writes `{{ center }}`, `{{ left }}`, `{{ right }}` or
// `{{ fill }}`: ordinary fields whose values are marks (private-use characters). This step runs after rendering.

export const LAYOUT_MARKS = { center: "\uE000", left: "\uE001", right: "\uE002", fill: "\uE003" } as const;

const MARKS = /([\uE000-\uE003])/u;
const EVERY_MARK = /[\uE000-\uE003]/gu;

/** A value without the marks: an app takes them out of every value, so that no value can carry one. */
export const stripMarks = (value: string): string => value.replace(EVERY_MARK, "");

const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });

/** Letters as people count them: an accented letter or an emoji of several parts is one. */
export const textWidth = (text: string): number => (/^[\x20-\x7e]*$/u.test(text) ? text.length : Array.from(graphemes.segment(text)).length);

export interface LayoutOptions {
  /** What fills a line. Default: a space. */
  pad?: string;
  /** Characters a line is padded to; without it (or `null`), the longest line. */
  width?: number | null;
}

const isMark = (piece: string): boolean => MARKS.test(piece);
const words = (pieces: readonly string[]): string => pieces.filter((piece) => !isMark(piece)).join("");
const fills = (pieces: readonly string[]): number => pieces.filter((piece) => piece === LAYOUT_MARKS.fill).length;

function spread(pieces: readonly string[], room: number, pad: string): string {
  let open = fills(pieces);
  let left = Math.max(room, open);
  return pieces
    .map((piece) => {
      if (!isMark(piece)) return piece;
      if (piece !== LAYOUT_MARKS.fill) return "";
      const size = Math.floor(left / open);
      left -= size;
      open -= 1;
      return pad.repeat(size);
    })
    .join("");
}

function line(pieces: readonly string[], full: number, pad: string): string {
  const text = words(pieces);
  const room = Math.max(0, full - textWidth(text));
  if (fills(pieces) > 0) return spread(pieces, room, pad);
  const align = pieces.find(isMark);
  if (align === undefined || text === "") return text;
  if (align === LAYOUT_MARKS.left) return text + pad.repeat(room);
  return pad.repeat(align === LAYOUT_MARKS.right ? room : Math.floor(room / 2)) + text;
}

export function layOut(text: string, options: LayoutOptions = {}): string {
  const lines = text.split("\n").map((part) => part.split(MARKS).filter((piece) => piece !== ""));
  const full = options.width ?? lines.reduce((longest, pieces) => Math.max(longest, textWidth(words(pieces)) + fills(pieces)), 0);
  return lines.map((pieces) => line(pieces, full, options.pad ?? " ")).join("\n");
}
