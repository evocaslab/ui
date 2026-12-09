/**
 * Small built-in flag drawings for the optional flags of `UiLanguageSwitch`: plain rectangles and paths, no network, no
 * emoji (an emoji flag is a font glyph: Windows shows two letters, and the look differs per platform). A region without
 * a drawing here shows no flag. Why flags are opt-in and never the only label: docs/decisions/0001-language-picker.md.
 */
export interface FlagShape {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}
export interface FlagPath {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}
export interface FlagDrawing {
  /** Width and height of the drawing's own coordinate space. */
  w: number;
  h: number;
  rects: readonly FlagShape[];
  paths: readonly FlagPath[];
}

/** Equal horizontal bands, top to bottom (3:2). */
function horizontal(...colours: string[]): FlagDrawing {
  const h = 6 / colours.length;
  return { w: 9, h: 6, rects: colours.map((fill, i) => ({ x: 0, y: i * h, w: 9, h, fill })), paths: [] };
}
/** Equal vertical bands, left to right (3:2). */
function vertical(...colours: string[]): FlagDrawing {
  const w = 9 / colours.length;
  return { w: 9, h: 6, rects: colours.map((fill, i) => ({ x: i * w, y: 0, w, h: 6, fill })), paths: [] };
}

const WHITE = "#ffffff";
const RED = "#c8102e";
const BLUE = "#003087";

const UNITED_STATES: FlagDrawing = {
  w: 19,
  h: 10,
  rects: [
    ...Array.from({ length: 7 }, (_, i) => ({ x: 0, y: i * (10 / 13) * 2, w: 19, h: 10 / 13, fill: RED })),
    { x: 0, y: 0, w: 7.6, h: (10 / 13) * 7, fill: BLUE },
  ],
  paths: [],
};
// White background first: the stripes above sit on it.
UNITED_STATES.rects = [{ x: 0, y: 0, w: 19, h: 10, fill: WHITE }, ...UNITED_STATES.rects];

const UNITED_KINGDOM: FlagDrawing = {
  w: 60,
  h: 30,
  rects: [{ x: 0, y: 0, w: 60, h: 30, fill: BLUE }],
  paths: [
    { d: "M0 0 L60 30 M60 0 L0 30", stroke: WHITE, strokeWidth: 6 },
    { d: "M0 0 L60 30 M60 0 L0 30", stroke: RED, strokeWidth: 2 },
    { d: "M30 0 V30 M0 15 H60", stroke: WHITE, strokeWidth: 10 },
    { d: "M30 0 V30 M0 15 H60", stroke: RED, strokeWidth: 6 },
  ],
};

const DRAWINGS: Readonly<Record<string, FlagDrawing>> = {
  UA: horizontal("#0057b7", "#ffd700"),
  DE: horizontal("#000000", "#dd0000", "#ffce00"),
  NL: horizontal("#ae1c28", WHITE, "#21468b"),
  PL: horizontal(WHITE, "#dc143c"),
  AT: horizontal("#ed2939", WHITE, "#ed2939"),
  ES: { ...horizontal("#aa151b", "#f1bf00", "#aa151b"), rects: [{ x: 0, y: 0, w: 9, h: 6, fill: "#aa151b" }, { x: 0, y: 1.5, w: 9, h: 3, fill: "#f1bf00" }] },
  HU: horizontal("#ce2939", WHITE, "#477050"),
  BG: horizontal(WHITE, "#00966e", "#d62612"),
  LT: horizontal("#fdb913", "#006a44", "#c1272d"),
  EE: horizontal("#0072ce", "#000000", WHITE),
  RU: horizontal(WHITE, "#0039a6", "#d52b1e"),
  FR: vertical("#0055a4", WHITE, "#ef4135"),
  IT: vertical("#009246", WHITE, "#ce2b37"),
  IE: vertical("#169b62", WHITE, "#ff883e"),
  RO: vertical("#002b7f", "#fcd116", "#ce1126"),
  GB: UNITED_KINGDOM,
  US: UNITED_STATES,
};

/** The drawing for an ISO 3166 region code ("UA", "gb"), or `undefined` when the lib has none. */
export function flagDrawing(region: string | undefined): FlagDrawing | undefined {
  return region === undefined ? undefined : DRAWINGS[region.toUpperCase()];
}

/** The regions that have a built-in drawing. */
export const FLAG_REGIONS: readonly string[] = Object.keys(DRAWINGS);
