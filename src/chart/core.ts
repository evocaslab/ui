// The chart core: a pure function, spec and rows in, an SVG string and a data table out. No DOM, no dependencies, so the
// same code draws on the server side of a build, in Vue (`UiChart`) and in the static page element. Label widths come
// from a fixed per-character estimate (`LABEL_CHAR_PX`), never from the browser, so the output is byte-for-byte the
// same everywhere: `src/chart/fixtures/*` holds the contract another renderer is tested against (the spec's JSON
// Schema is `chartSpec.schema.json`). Colours are `--ui-chart-N` tokens with a fallback; text and axes use currentColor.

/**
 * What a chart draws. `grouped-bar` and a `bar` with a `series` field both put one bar per series side by side;
 * `stacked-bar` and `stacked-area` put the series on top of each other (values of 0 or more).
 */
export type ChartKind = "bar" | "grouped-bar" | "line" | "scatter" | "stacked-bar" | "stacked-area";
export type ChartAxisType = "category" | "number" | "time";

export interface ChartAxis {
  /** The row field this axis reads. */
  field: string;
  /** The axis title; the unit is appended in parentheses. */
  label: string;
  /** `category` for bar and grouped bar (default), `number` for scatter (default), `time` for dates and instants. */
  type?: ChartAxisType;
  unit?: string;
  min?: number;
  max?: number;
  /** A `time` x axis with one value per day: a day without a row is "no data" (a gap and a table cell), not skipped. */
  every?: "day";
}

export interface ChartSpec {
  kind: ChartKind;
  title: string;
  /** One sentence for people who do not see the chart: the SVG description and the figure caption. */
  summary?: string;
  x: ChartAxis;
  y: ChartAxis;
  /** A row field that groups rows into series (one colour, dash and marker each). */
  series?: string;
  /** The x value whose figures are not final yet (today): shaded in the plot and said in the point and table texts. */
  unfinished?: string | number;
  width?: number;
  height?: number;
}

export type ChartRow = Readonly<Record<string, string | number | null>>;

export interface ChartOptions {
  width?: number;
  height?: number;
  /** Series names to leave out of the drawing (a legend toggle); the table and the legend keep them. */
  hidden?: readonly string[];
  /** A zoom: the visible x range, in ms for `time` and in x units for `number`. */
  xRange?: readonly [number, number];
  /** `svg` draws the legend inside the SVG (a static copy); `none` leaves it to the caller (real buttons). */
  legend?: "svg" | "none";
  /** Prefix of the ids inside the SVG: unique per chart on a page. */
  idPrefix?: string;
  /**
   * How a mark gets its series colour: `style` (default) writes `style="fill:var(--ui-chart-N, …)"`; `class` writes
   * `class="ui-chart-fill-N"` / `ui-chart-stroke-N` (N = 1 to 8, cycling) and leaves the colour to chart.css, so a page
   * with a strict CSP needs no `style-src-attr 'unsafe-inline'`.
   */
  colours?: "style" | "class";
  /** The words for a missing value and an unfinished x; default "no data" and "not finished". */
  words?: { noData?: string; unfinished?: string };
  /**
   * For a chart with its own hover box (`UiChart`, `<ui-chart>`): no `<title>`, which the browser shows as a second
   * tooltip. The chart is named by `aria-label`, and a shaded band carries its word in `data-word`.
   */
  interactive?: boolean;
}

/** A mark the keyboard can focus: its pixel position in the SVG and the text a screen reader or tooltip shows. */
export interface ChartPoint {
  series: string;
  /** Index into the rows the chart was given. */
  row: number;
  px: number;
  py: number;
  label: string;
}

export interface ChartLegendItem {
  series: string;
  /** The `--ui-chart-N` custom property of this series. */
  token: string;
  /** A CSS colour value: the token with its fallback. */
  colour: string;
  hidden: boolean;
}

export interface ChartResult {
  svg: string;
  table: string;
  points: ChartPoint[];
  legend: ChartLegendItem[];
  warnings: string[];
  /** The plot box inside the SVG, px. */
  plot: { left: number; top: number; width: number; height: number };
  /** The whole x range of the data (ms for time): the limits of a zoom. Absent for a category axis. */
  xDomain?: [number, number];
  /** The x range drawn now (equals `xDomain` unless zoomed). */
  xShown?: [number, number];
}

/**
 * How many marks (points, or bars) one chart may draw before the core warns and tells the caller to aggregate or to use
 * a canvas library (ECharts, uPlot). Measured, not guessed: `e2e/chart-redraw.perf.ts` redraws a line chart in
 * Chromium (string build, `innerHTML`, forced layout) and prints the median per size; the budget is the largest size
 * tried whose median stays under half a 60 fps frame (8 ms): 1000 marks took 5.1 ms, 2000 took 9.7 ms (dev machine at
 * load 33, so a slow estimate). Cost is linear, about 5 us a mark. The table is in `docs/design/chart-core.md`.
 */
export const POINT_BUDGET = 1000;

/** Average advance of one label character at 12 px, the fixed estimate every layout step uses. */
export const LABEL_CHAR_PX = 7;
export const DEFAULT_WIDTH = 640;
export const DEFAULT_HEIGHT = 320;

const FONT_PX = 12;
const TICK_GAP = 6;
const AXIS_TITLE_H = 18;
const TICK_LABEL_H = 16;
const LEGEND_ROW_H = 20;
const PLOT_RIGHT = 16;
/** Direct labels: gap after the last point, vertical room one label needs, and the most of the width the margin may take. */
const LABEL_GAP = 6;
const LABEL_ROW_H = 14;
const LABEL_MARGIN_SHARE = 0.25;
const PALETTE = ["#0072b2", "#c44e00", "#00875f", "#b5499c", "#6f55c0", "#8a6d00", "#1b7f9c", "#a33a3a"] as const;
const DASHES = ["", "6 3", "2 3", "8 3 2 3"] as const;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const TIME_STEPS = [...[1000, 60_000].flatMap((unit) => [1, 2, 5, 10, 15, 30].map((n) => n * unit)), HOUR, 3 * HOUR, 6 * HOUR, 12 * HOUR, DAY, 2 * DAY, 7 * DAY, 14 * DAY, 30 * DAY, 91 * DAY, 182 * DAY, 365 * DAY] as const;

/** Escape text for an XML or HTML text node and for a double-quoted attribute. */
export function esc(text: string): string {
  // Most cells hold nothing to escape, and a large chart escapes three per row: skip the four passes then.
  if (!/[&<>"]/.test(text)) return text;
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function r2(n: number): string {
  return String(Math.round(n * 100) / 100);
}

/** A number as a label: at most 6 significant digits, no exponent for ordinary sizes. */
export function formatNumber(n: number): string {
  const rounded = Number(n.toPrecision(6));
  return Object.is(rounded, -0) ? "0" : String(rounded);
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** UTC, so the same instant draws the same label on every machine. */
export function formatTime(ms: number, withClock: boolean, withSeconds = false): string {
  const d = new Date(ms);
  const date = `${String(d.getUTCFullYear())}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  return withClock ? `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}${withSeconds ? `:${pad(d.getUTCSeconds())}` : ""}` : date;
}

function niceStep(raw: number): number {
  const exp = 10 ** Math.floor(Math.log10(raw));
  const f = raw / exp;
  let nice = 10;
  if (f <= 1) nice = 1;
  else if (f <= 2) nice = 2;
  else if (f <= 5) nice = 5;
  return nice * exp;
}

function multiples(lo: number, hi: number, step: number): number[] {
  const out: number[] = [];
  const first = Math.ceil(lo / step - 1e-9);
  for (let k = first; out.length < 200; k += 1) {
    const t = Number((k * step).toPrecision(12));
    if (t > hi + step * 1e-9) break;
    out.push(t);
  }
  return out;
}

interface NumericScale {
  lo: number;
  hi: number;
  ticks: number[];
}


interface Fixed {
  lo: boolean;
  hi: boolean;
}

/** A linear domain with round ticks; an unfixed end grows to the next tick so the data never touches the frame. */
function niceScale(lo: number, hi: number, fixed: Fixed): NumericScale {
  let a = lo;
  let b = hi;
  // a fixed end beyond all the data: the free end follows it
  if (b < a) {
    if (fixed.lo) b = a;
    else a = b;
  }
  if (b - a <= 0) {
    a -= 1;
    b += 1;
  }
  const step = niceStep((b - a) / 4);
  if (!fixed.lo) a = Math.floor(a / step + 1e-9) * step;
  if (!fixed.hi) b = Math.ceil(b / step - 1e-9) * step;
  return { lo: Number(a.toPrecision(12)), hi: Number(b.toPrecision(12)), ticks: multiples(a, b, step) };
}

function timeScale(lo: number, hi: number, fixed: Fixed): NumericScale {
  let a = lo;
  let b = hi;
  // a fixed end beyond all the data: the free end follows it
  if (b < a) {
    if (fixed.lo) b = a;
    else a = b;
  }
  if (b - a <= 0) {
    a -= DAY;
    b += DAY;
  }
  const want = (b - a) / 5;
  const step = TIME_STEPS.find((s) => s >= want) ?? niceStep(want / DAY) * DAY;
  return { lo: a, hi: b, ticks: multiples(a, b, step) };
}

function keepEvery(items: number[], room: number, each: number): number[] {
  if (items.length === 0) return items;
  const k = Math.max(1, Math.ceil((each + 8) / Math.max(room / items.length, 1)));
  return k === 1 ? items : items.filter((_, i) => i % k === 0);
}

function toNumber(value: string | number | null, time: boolean): number | null {
  // A blank cell is no value: `Number("")` would make it a zero.
  if (value === null || (typeof value === "string" && value.trim() === "")) return null;
  const n = typeof value === "number" || !time ? Number(value) : Date.parse(value);
  return Number.isFinite(n) ? n : null;
}

function axisTitle(axis: ChartAxis): string {
  return axis.unit === undefined || axis.unit === "" ? axis.label : `${axis.label} (${axis.unit})`;
}

function withUnit(value: string, unit: string | undefined): string {
  return unit === undefined || unit === "" ? value : `${value} ${unit}`;
}

function cell(value: string | number | null): string {
  return value === null ? "" : String(value);
}

function tokenOf(index: number): string {
  return `--ui-chart-${String(index + 1)}`;
}

/** The CSS colour of series `index`: its token with a fallback. */
export function seriesColour(index: number): string {
  return `var(${tokenOf(index)}, ${PALETTE[index % PALETTE.length] ?? "#0072b2"})`;
}

/** The attribute that paints a mark in series `index`: an inline style, or a class when `classes` is set. */
function paint(property: "fill" | "stroke", index: number, classes: boolean): string {
  if (classes) return ` class="ui-chart-${property}-${String((index % PALETTE.length) + 1)}"`;
  return ` style="${property}:${seriesColour(index)}"`;
}

interface MarkerAt {
  shape: number;
  cx: number;
  cy: number;
  r: number;
}

function marker(at: MarkerAt, extra: string): string {
  const { cx, cy, r } = at;
  const s = at.shape % 3;
  if (s === 0) return `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"${extra}/>`;
  if (s === 1) return `<rect x="${r2(cx - r)}" y="${r2(cy - r)}" width="${r2(2 * r)}" height="${r2(2 * r)}"${extra}/>`;
  const pts = `${r2(cx)},${r2(cy - r * 1.2)} ${r2(cx + r * 1.2)},${r2(cy + r)} ${r2(cx - r * 1.2)},${r2(cy + r)}`;
  return `<polygon points="${pts}"${extra}/>`;
}

interface Datum {
  row: number;
  series: number;
  /** Category index, or the x value (ms for time). */
  x: number;
  y: number;
}

/** The rows turned into numbers: series and category names in first-seen order, one datum per usable row. */
interface Collected {
  seriesNames: string[];
  categories: string[];
  data: Datum[];
  /** Every x a row (or `x.every`) names, sorted, also those without a value. */
  positions: number[];
  /** `holeKey` of every series and x that is said to have no value: a row with a blank y, or a day `x.every` added. */
  holes: Set<string>;
}

function holeKey(series: number, x: number): string {
  return `${String(series)}|${String(x)}`;
}

function xValue(raw: string | number, xType: ChartAxisType, categories: string[]): number | null {
  if (xType !== "category") return toNumber(raw, xType === "time");
  const label = String(raw);
  if (!categories.includes(label)) categories.push(label);
  return categories.indexOf(label);
}

/** The days between the first and last position (or the axis limits) that no row names. */
function missingDays(spec: ChartSpec, positions: readonly number[]): number[] {
  if (spec.x.every !== "day" || spec.x.type !== "time" || positions.length === 0) return [];
  const have = new Set(positions.map((x) => Math.floor(x / DAY)));
  const first = Math.floor((spec.x.min ?? Math.min(...positions)) / DAY);
  const last = Math.floor((spec.x.max ?? Math.max(...positions)) / DAY);
  const out: number[] = [];
  // Ten years of days: a wrong limit must not hang the page.
  for (let day = first; day <= last && day - first < 3660; day += 1) if (!have.has(day)) out.push(day * DAY);
  return out;
}

function collect(spec: ChartSpec, rows: readonly ChartRow[], xType: ChartAxisType): Collected {
  const seriesNames: string[] = spec.series === undefined ? [spec.y.label] : [];
  const categories: string[] = [];
  const data: Datum[] = [];
  const positions = new Set<number>();
  const holes = new Set<string>();
  rows.forEach((row, index) => {
    const name = spec.series === undefined ? spec.y.label : cell(row[spec.series] ?? null);
    if (!seriesNames.includes(name)) seriesNames.push(name);
    const rawX = row[spec.x.field] ?? null;
    if (rawX === null) return;
    const x = xValue(rawX, xType, categories);
    if (x === null) return;
    positions.add(x);
    const series = seriesNames.indexOf(name);
    const y = toNumber(row[spec.y.field] ?? null, false);
    if (y === null) holes.add(holeKey(series, x));
    else data.push({ row: index, series, x, y });
  });
  for (const x of missingDays(spec, [...positions])) {
    positions.add(x);
    seriesNames.forEach((_, series) => holes.add(holeKey(series, x)));
  }
  return { seriesNames, categories, data, positions: [...positions].sort((a, b) => a - b), holes };
}

/** Everything the drawing steps share. */
interface Model extends Collected {
  spec: ChartSpec;
  xType: ChartAxisType;
  categorical: boolean;
  isBar: boolean;
  isStack: boolean;
  /** The positions of a stack where a visible series has no value: the whole stack is left out there. */
  broken: Set<number>;
  words: { noData: string; unfinished: string };
  hidden: Set<string>;
  xDomain: [number, number] | undefined;
  xScale: NumericScale | undefined;
  yScale: NumericScale;
  /** The data of visible series inside the x range. */
  visible: Datum[];
  /** Colour marks by class (`colours: "class"`) instead of an inline style. */
  classes: boolean;
  interactive: boolean;
}

/** The smallest step between two x values: the room one bar, or one group, has on a number or time axis. */
function barStep(xs: readonly number[], time: boolean): number {
  const steps = xs.slice(1).map((x, i) => x - (xs[i] ?? x));
  const alone = time ? DAY : 1;
  return steps.length > 0 ? Math.min(...steps) : alone;
}

function isBarKind(kind: ChartKind): boolean {
  return kind === "bar" || kind === "grouped-bar" || kind === "stacked-bar";
}

/** The x value `spec.unfinished` names, in the axis's numbers; undefined when it names none. */
function unfinishedAt(m: Collected & { spec: ChartSpec; xType: ChartAxisType }): number | undefined {
  const raw = m.spec.unfinished;
  if (raw === undefined) return undefined;
  const x = m.xType === "category" ? m.categories.indexOf(String(raw)) : toNumber(raw, m.xType === "time");
  return x === null || !m.positions.includes(x) ? undefined : x;
}

function stackBreaks(c: Collected, hidden: ReadonlySet<string>): Set<number> {
  const have = new Set(c.data.map((d) => holeKey(d.series, d.x)));
  const shown = c.seriesNames.flatMap((name, i) => (hidden.has(name) ? [] : [i]));
  return new Set(c.positions.filter((x) => shown.some((series) => !have.has(holeKey(series, x)))));
}

/** The values the y axis has to hold: the single values, or the totals of the stacks. */
function yValues(visible: readonly Datum[], stack: boolean): number[] {
  if (!stack) return visible.map((d) => d.y);
  const totals = new Map<number, number>();
  for (const d of visible) totals.set(d.x, (totals.get(d.x) ?? 0) + d.y);
  return [...totals.values()];
}

function xScaleOf(model: Collected, spec: ChartSpec, options: ChartOptions): { domain?: [number, number]; scale?: NumericScale } {
  const xType = spec.x.type ?? (spec.kind === "scatter" ? "number" : "category");
  if (xType === "category" || model.data.length === 0) return {};
  const xs = model.positions;
  const domain: [number, number] = [spec.x.min ?? Math.min(...xs), spec.x.max ?? Math.max(...xs)];
  const zoomed = options.xRange !== undefined;
  // Bars need half a step of room at each end, or the first and the last are cut off.
  const pad = isBarKind(spec.kind) ? barStep(xs, xType === "time") / 2 : 0;
  const [from, to] = options.xRange ?? domain;
  const lo = from <= domain[0] ? from - pad : from;
  const hi = to >= domain[1] ? to + pad : to;
  const fixed = { lo: zoomed || spec.x.min !== undefined, hi: zoomed || spec.x.max !== undefined };
  return { domain, scale: xType === "time" ? timeScale(lo, hi, fixed) : niceScale(lo, hi, fixed) };
}

function buildModel(spec: ChartSpec, rows: readonly ChartRow[], options: ChartOptions): Model {
  const xType: ChartAxisType = spec.x.type ?? (spec.kind === "scatter" ? "number" : "category");
  const isStack = spec.kind === "stacked-bar" || spec.kind === "stacked-area";
  const isBar = isBarKind(spec.kind);
  const collected = collect(spec, rows, xType);
  const hidden = new Set(options.hidden ?? []);
  const { domain, scale } = xScaleOf(collected, spec, options);
  const broken = isStack ? stackBreaks(collected, hidden) : new Set<number>();
  const visible = collected.data.filter(
    (d) => !hidden.has(collected.seriesNames[d.series] ?? "") && !broken.has(d.x) && (scale === undefined || (d.x >= scale.lo && d.x <= scale.hi)),
  );
  // y domain: bars and stacks always reach zero unless the spec says otherwise.
  const ys = yValues(visible, isStack);
  const fromZero = isBar || isStack;
  let yLo = spec.y.min ?? (ys.length > 0 ? Math.min(...ys) : 0);
  let yHi = spec.y.max ?? (ys.length > 0 ? Math.max(...ys) : 1);
  if (fromZero && spec.y.min === undefined) yLo = Math.min(yLo, 0);
  if (fromZero && spec.y.max === undefined) yHi = Math.max(yHi, 0);
  const yScale = niceScale(yLo, yHi, { lo: spec.y.min !== undefined, hi: spec.y.max !== undefined });
  const words = { noData: options.words?.noData ?? "no data", unfinished: options.words?.unfinished ?? "not finished" };
  return { ...collected, spec, xType, categorical: xType === "category", isBar, isStack, broken, words, hidden, xDomain: domain, xScale: scale, yScale, visible, classes: options.colours === "class", interactive: options.interactive === true };
}

interface Layout {
  width: number;
  height: number;
  prefix: string;
  left: number;
  top: number;
  plotW: number;
  plotH: number;
  /** Extra right margin that holds the direct labels of the line series, px (0 when none can be written). */
  labelRoom: number;
  legend: { name: string; x: number; row: number }[];
  px: (v: number) => number;
  py: (v: number) => number;
  xLabel: (v: number) => string;
}

function legendLayout(names: readonly string[], width: number): { items: { name: string; x: number; row: number }[]; rows: number } {
  const items: { name: string; x: number; row: number }[] = [];
  let cursor = 0;
  let row = 0;
  for (const name of names) {
    const w = 28 + name.length * LABEL_CHAR_PX + 16;
    if (cursor > 0 && cursor + w > width - 16) {
      cursor = 0;
      row += 1;
    }
    items.push({ name, x: cursor, row });
    cursor += w;
  }
  return { items, rows: row + 1 };
}

function labelWidth(name: string): number {
  return name.length * LABEL_CHAR_PX;
}

/** The right margin the direct labels need: the widest name that fits the cap; 0 unless several line series exist. */
function labelRoomOf(m: Model, width: number): number {
  if (m.spec.kind !== "line" || m.seriesNames.length < 2) return 0;
  const cap = Math.floor(width * LABEL_MARGIN_SHARE);
  const fits = m.seriesNames.map(labelWidth).filter((w) => w <= cap);
  return fits.length === 0 ? 0 : Math.max(...fits) + LABEL_GAP;
}

function buildLayout(m: Model, options: ChartOptions): Layout {
  const width = options.width ?? m.spec.width ?? DEFAULT_WIDTH;
  const height = options.height ?? m.spec.height ?? DEFAULT_HEIGHT;
  const legendOn = (options.legend ?? "svg") === "svg" && m.seriesNames.length > 1;
  const lay = legendOn ? legendLayout(m.seriesNames, width) : { items: [], rows: 0 };
  const yLabelW = Math.max(...m.yScale.ticks.map((t) => formatNumber(t).length), 1) * LABEL_CHAR_PX;
  const left = 8 + AXIS_TITLE_H + TICK_GAP + yLabelW + 6;
  const top = 12 + lay.rows * LEGEND_ROW_H;
  const bottom = 8 + AXIS_TITLE_H + TICK_GAP + TICK_LABEL_H + 6;
  const labelRoom = labelRoomOf(m, width);
  const plotW = Math.max(width - left - PLOT_RIGHT - labelRoom, 10);
  const plotH = Math.max(height - top - bottom, 10);
  const xs = m.xScale ?? { lo: 0, hi: 1, ticks: [] };
  const clock = xs.hi - xs.lo < 3 * DAY;
  return {
    width,
    height,
    prefix: options.idPrefix ?? "ui-chart",
    left,
    top,
    plotW,
    plotH,
    labelRoom,
    legend: lay.items,
    px: (v) => (m.categorical ? left + ((v + 0.5) / Math.max(m.categories.length, 1)) * plotW : left + ((v - xs.lo) / (xs.hi - xs.lo)) * plotW),
    py: (v) => top + plotH - ((v - m.yScale.lo) / (m.yScale.hi - m.yScale.lo)) * plotH,
    xLabel: (v) => (m.xType === "time" ? formatTime(v, clock, xs.hi - xs.lo < 600_000) : formatNumber(v)),
  };
}

function drawLegend(m: Model, l: Layout): string[] {
  if (l.legend.length === 0) return [];
  const out = ['<g class="ui-chart-legend" fill="currentColor">'];
  for (const item of l.legend) {
    const i = m.seriesNames.indexOf(item.name);
    const cy = 10 + item.row * LEGEND_ROW_H;
    const gx = l.left - 8 + item.x;
    const dash = DASHES[i % 4] ?? "";
    let swatch: string;
    if (m.isBar || m.isStack) swatch = `<rect x="${r2(gx)}" y="${r2(cy - 5)}" width="14" height="10"${paint("fill", i, m.classes)}/>`;
    else if (m.spec.kind === "line") {
      const dashAttr = dash === "" ? "" : ` stroke-dasharray="${dash}"`;
      swatch = `<line x1="${r2(gx)}" x2="${r2(gx + 16)}" y1="${r2(cy)}" y2="${r2(cy)}" stroke-width="2"${paint("stroke", i, m.classes)}${dashAttr}/>`;
    } else swatch = marker({ shape: i, cx: gx + 8, cy, r: 4 }, paint("fill", i, m.classes));
    const off = m.hidden.has(item.name) ? ' opacity="0.4"' : "";
    out.push(`<g data-series="${esc(item.name)}"${off}>${swatch}<text x="${r2(gx + 22)}" y="${r2(cy + 4)}">${esc(item.name)}</text></g>`);
  }
  out.push("</g>");
  return out;
}

function xTickLabels(m: Model, l: Layout): string[] {
  const baseY = l.top + l.plotH + TICK_GAP + 10;
  const out: string[] = [];
  if (m.categorical) {
    const widest = Math.max(...m.categories.map((c) => c.length), 1) * LABEL_CHAR_PX;
    const every = Math.max(1, Math.ceil((widest + 8) / (l.plotW / Math.max(m.categories.length, 1))));
    m.categories.forEach((c, i) => {
      if (i % every === 0) out.push(`<text x="${r2(l.px(i))}" y="${r2(baseY)}" text-anchor="middle">${esc(c)}</text>`);
    });
    return out;
  }
  const scale = m.xScale;
  if (scale === undefined) return out;
  const labels = scale.ticks.map((t) => l.xLabel(t));
  const widest = Math.max(...labels.map((s) => s.length), 1) * LABEL_CHAR_PX;
  const keep = new Set(keepEvery(scale.ticks, l.plotW, widest));
  scale.ticks.forEach((t, i) => {
    if (!keep.has(t)) return;
    const label = labels[i] ?? "";
    const half = (label.length * LABEL_CHAR_PX) / 2;
    let anchor = "middle";
    if (l.px(t) + half > l.width) anchor = "end";
    else if (l.px(t) - half < 0) anchor = "start";
    out.push(`<text x="${r2(l.px(t))}" y="${r2(baseY)}" text-anchor="${anchor}">${esc(label)}</text>`);
  });
  return out;
}

function drawAxes(m: Model, l: Layout): string[] {
  const out = [`<g class="ui-chart-grid" stroke="currentColor" stroke-opacity="0.2" fill="none">`];
  for (const t of m.yScale.ticks) out.push(`<line x1="${r2(l.left)}" x2="${r2(l.left + l.plotW)}" y1="${r2(l.py(t))}" y2="${r2(l.py(t))}"/>`);
  out.push("</g>", `<g class="ui-chart-axes" stroke="currentColor" stroke-opacity="0.6" fill="none">`);
  out.push(`<line x1="${r2(l.left)}" x2="${r2(l.left)}" y1="${r2(l.top)}" y2="${r2(l.top + l.plotH)}"/>`);
  out.push(`<line x1="${r2(l.left)}" x2="${r2(l.left + l.plotW)}" y1="${r2(l.top + l.plotH)}" y2="${r2(l.top + l.plotH)}"/>`, "</g>");
  out.push(`<g class="ui-chart-ticks" fill="currentColor">`);
  for (const t of m.yScale.ticks) out.push(`<text x="${r2(l.left - TICK_GAP)}" y="${r2(l.py(t) + 4)}" text-anchor="end">${formatNumber(t)}</text>`);
  out.push(...xTickLabels(m, l), "</g>");
  out.push(
    `<g class="ui-chart-titles" fill="currentColor" font-weight="600"><text x="${r2(l.left + l.plotW / 2)}" y="${r2(l.height - 8)}" text-anchor="middle">${esc(axisTitle(m.spec.x))}</text>` +
      `<text transform="translate(${r2(8 + AXIS_TITLE_H - 4)} ${r2(l.top + l.plotH / 2)}) rotate(-90)" text-anchor="middle">${esc(axisTitle(m.spec.y))}</text></g>`,
  );
  return out;
}

function readout(m: Model, l: Layout, d: Datum): string {
  const xText = m.categorical ? (m.categories[d.x] ?? "") : l.xLabel(d.x);
  const note = d.x === unfinishedAt(m) ? `, ${m.words.unfinished}` : "";
  const body = `${xText}: ${withUnit(formatNumber(d.y), m.spec.y.unit)}${note}`;
  return m.seriesNames.length > 1 || m.spec.series !== undefined ? `${m.seriesNames[d.series] ?? ""}, ${body}` : body;
}

/** The width of one x position: a category's band, or the smallest step on a number or time axis. */
function bandWidth(m: Model, l: Layout): number {
  const scale = m.xScale;
  if (scale === undefined) return l.plotW / Math.max(m.categories.length, 1);
  return (barStep(m.positions, m.xType === "time") / (scale.hi - scale.lo)) * l.plotW;
}

function drawBars(m: Model, l: Layout): { out: string[]; points: ChartPoint[] } {
  const out: string[] = [];
  const points: ChartPoint[] = [];
  // A category axis has one band per name; a number or time axis places each bar at its value.
  const group = bandWidth(m, l) * 0.8;
  const each = m.isStack ? group : group / m.seriesNames.length;
  const zero = l.py(Math.min(Math.max(0, m.yScale.lo), m.yScale.hi));
  const tops = new Map<number, number>();
  for (const d of [...m.visible].sort((a, b) => (m.isStack ? a.series - b.series : 0))) {
    const name = m.seriesNames[d.series] ?? "";
    const x0 = l.px(d.x) - group / 2 + (m.isStack ? 0 : d.series * each);
    const below = m.isStack ? (tops.get(d.x) ?? 0) : 0;
    if (m.isStack) tops.set(d.x, below + d.y);
    const base = m.isStack ? l.py(below) : zero;
    const y1 = l.py(below + d.y);
    const barY = Math.min(y1, base);
    out.push(
      `<rect data-series="${esc(name)}" x="${r2(x0)}" y="${r2(barY)}" width="${r2(Math.max(each - 1, 1))}" height="${r2(Math.abs(base - y1))}"${paint("fill", d.series, m.classes)}/>`,
    );
    points.push({ series: name, row: d.row, px: x0 + each / 2, py: barY, label: readout(m, l, d) });
  }
  return { out, points };
}

/** The positions in view, split where a stack is broken: each run is drawn as one area. */
function stackRuns(m: Model): number[][] {
  const runs: number[][] = [];
  let run: number[] = [];
  for (const x of [...m.positions, undefined]) {
    if (x !== undefined && !m.broken.has(x)) run.push(x);
    else if (run.length > 0) {
      runs.push(run);
      run = [];
    }
  }
  return runs;
}

function drawAreas(m: Model, l: Layout): { out: string[]; points: ChartPoint[] } {
  const out: string[] = [];
  const points: ChartPoint[] = [];
  const values = new Map(m.visible.map((d) => [holeKey(d.series, d.x), d]));
  const tops = new Map<number, number>();
  const thin = Math.min(bandWidth(m, l) * 0.4, 12);
  m.seriesNames.forEach((name, i) => {
    if (m.hidden.has(name)) return;
    for (const run of stackRuns(m)) {
      const upper: string[] = [];
      const lower: string[] = [];
      for (const x of run) {
        const d = values.get(holeKey(i, x));
        if (d === undefined) continue;
        const below = tops.get(x) ?? 0;
        tops.set(x, below + d.y);
        // One position between two gaps has no width: it is drawn as a thin bar.
        const edges = run.length === 1 ? [l.px(x) - thin / 2, l.px(x) + thin / 2] : [l.px(x)];
        for (const px of edges) {
          upper.push(`${r2(px)},${r2(l.py(below + d.y))}`);
          lower.unshift(`${r2(px)},${r2(l.py(below))}`);
        }
        points.push({ series: name, row: d.row, px: l.px(x), py: l.py(below + d.y), label: readout(m, l, d) });
      }
      if (upper.length > 0) out.push(`<polygon data-series="${esc(name)}" points="${[...upper, ...lower].join(" ")}"${paint("fill", i, m.classes)}/>`);
    }
  });
  return { out, points };
}

/** A dashed column over one position, with its word above the plot when it fits. */
function column(m: Model, l: Layout, { x, kind }: { x: number; kind: "missing" | "unfinished" }): string {
  const width = Math.max(bandWidth(m, l) * 0.9, 4);
  const word = kind === "missing" ? m.words.noData : m.words.unfinished;
  const half = labelWidth(word) / 2;
  const centre = Math.min(Math.max(l.px(x), half), l.width - half);
  const fill = kind === "unfinished" ? ' fill="currentColor" fill-opacity="0.08"' : ' fill="none"';
  const rect = `<rect class="ui-chart-${kind}" x="${r2(l.px(x) - width / 2)}" y="${r2(l.top)}" width="${r2(width)}" height="${r2(l.plotH)}"${fill} stroke="currentColor" stroke-opacity="0.35" stroke-dasharray="3 3"${m.interactive ? ` data-word="${esc(word)}" pointer-events="all"/>` : `><title>${esc(word)}</title></rect>`}`;
  return kind === "unfinished" ? `${rect}<text x="${r2(centre)}" y="${r2(l.top - 2)}" text-anchor="middle" fill="currentColor">${esc(word)}</text>` : rect;
}

/** Bars and stacks mark their empty positions (a missing bar would read as 0); every kind marks the unfinished one. */
function drawColumns(m: Model, l: Layout): string[] {
  const out: string[] = [];
  const inView = (x: number): boolean => m.xScale === undefined || (x >= m.xScale.lo && x <= m.xScale.hi);
  if (m.isBar || m.isStack) {
    const shown = new Set(m.visible.map((d) => d.x));
    const anyShown = m.seriesNames.some((name) => !m.hidden.has(name));
    for (const x of m.positions) if (anyShown && !shown.has(x) && inView(x)) out.push(column(m, l, { x, kind: "missing" }));
  }
  const today = unfinishedAt(m);
  if (today !== undefined && inView(today)) out.push(column(m, l, { x: today, kind: "unfinished" }));
  return out;
}

function drawPoints(m: Model, l: Layout): { out: string[]; points: ChartPoint[] } {
  const out: string[] = [];
  const points: ChartPoint[] = [];
  const sorted = [...m.visible].sort((a, b) => a.series - b.series || a.x - b.x || a.row - b.row);
  if (m.spec.kind === "line") {
    m.seriesNames.forEach((name, i) => {
      const mine = sorted.filter((d) => d.series === i);
      if (mine.length === 0) return;
      const gapBefore = (d: Datum, k: number): boolean => {
        const prev = mine[k - 1];
        return prev === undefined || m.positions.some((x) => x > prev.x && x < d.x && m.holes.has(holeKey(i, x)));
      };
      const path = mine.map((d, k) => `${gapBefore(d, k) ? "M" : "L"}${r2(l.px(d.x))} ${r2(l.py(d.y))}`).join("");
      const dash = DASHES[i % 4] ?? "";
      const dashAttr = dash === "" ? "" : ` stroke-dasharray="${dash}"`;
      out.push(`<path data-series="${esc(name)}" d="${path}" fill="none" stroke-width="2" stroke-linejoin="round"${dashAttr}${paint("stroke", i, m.classes)}/>`);
    });
  }
  for (const d of sorted) {
    const name = m.seriesNames[d.series] ?? "";
    const at = { shape: d.series, cx: l.px(d.x), cy: l.py(d.y), r: m.spec.kind === "line" ? 3 : 4 };
    out.push(marker(at, ` data-series="${esc(name)}"${paint("fill", d.series, m.classes)}`));
    points.push({ series: name, row: d.row, px: at.cx, py: at.cy, label: readout(m, l, d) });
  }
  return { out, points };
}

/**
 * The series name at the last point of each visible line series, right of the point. A name is written only when it
 * fits inside the chart and does not come within a label row of one already written (earlier series win); otherwise the
 * legend stays the only place that names it.
 */
function drawLabels(m: Model, l: Layout, points: readonly ChartPoint[]): string[] {
  if (l.labelRoom === 0) return [];
  const ends = new Map<string, ChartPoint>();
  for (const p of points) ends.set(p.series, p); // points are sorted by series then x: the last one wins
  const placed: number[] = [];
  const texts: string[] = [];
  m.seriesNames.forEach((name) => {
    const end = ends.get(name);
    if (end === undefined || m.hidden.has(name)) return;
    const x = end.px + LABEL_GAP;
    const y = end.py + 4;
    if (x + labelWidth(name) > l.width - 4 || placed.some((p) => Math.abs(p - y) < LABEL_ROW_H)) return;
    placed.push(y);
    texts.push(`<text data-series="${esc(name)}" x="${r2(x)}" y="${r2(y)}">${esc(name)}</text>`);
  });
  return texts.length === 0 ? [] : [`<g class="ui-chart-labels" fill="currentColor">`, ...texts, "</g>"];
}

/** The rows of the table; with `x.every`, the added days too, all in time order. */
function tableRows(spec: ChartSpec, m: Collected, rows: readonly ChartRow[]): readonly ChartRow[] {
  const days = missingDays(
    spec,
    rows.flatMap((row) => toNumber(row[spec.x.field] ?? null, true) ?? []),
  );
  if (days.length === 0) return rows;
  const added = days.flatMap((day) =>
    m.seriesNames.map((name): ChartRow => {
      const row: Record<string, string | null> = { [spec.x.field]: formatTime(day, false), [spec.y.field]: null };
      if (spec.series !== undefined) row[spec.series] = name;
      return row;
    }),
  );
  const at = (row: ChartRow): number => toNumber(row[spec.x.field] ?? null, true) ?? 0;
  return [...rows, ...added].sort((a, b) => at(a) - at(b));
}

/** Every row, also those of hidden series and outside a zoom, so the text copy is the whole data. */
function buildTable(m: Model, rows: readonly ChartRow[]): string {
  const { spec } = m;
  const head = [spec.series === undefined ? "" : `<th scope="col">${esc(spec.series)}</th>`, `<th scope="col">${esc(axisTitle(spec.x))}</th>`, `<th scope="col">${esc(axisTitle(spec.y))}</th>`].join("");
  const body = tableRows(spec, m, rows)
    .map((row) => {
      const s = spec.series === undefined ? "" : `<td>${esc(cell(row[spec.series] ?? null))}</td>`;
      const x = cell(row[spec.x.field] ?? null);
      const note = spec.unfinished !== undefined && x === String(spec.unfinished) ? ` (${m.words.unfinished})` : "";
      const y = toNumber(row[spec.y.field] ?? null, false) === null ? m.words.noData : cell(row[spec.y.field] ?? null);
      return `<tr>${s}<td>${esc(x + note)}</td><td>${esc(y)}</td></tr>`;
    })
    .join("\n");
  return `<table class="ui-chart-table">\n<caption>${esc(spec.title)}</caption>\n<thead><tr>${head}</tr></thead>\n<tbody>\n${body}\n</tbody>\n</table>`;
}

function svgOpen(spec: ChartSpec, l: Layout, interactive: boolean): string[] {
  const titleId = `${l.prefix}-title`;
  const descId = `${l.prefix}-desc`;
  const summary = spec.summary ?? "";
  const hasDesc = summary !== "";
  const name = interactive
    ? `aria-label="${esc(hasDesc ? `${spec.title} ${summary}` : spec.title)}"`
    : `aria-labelledby="${titleId}${hasDesc ? ` ${descId}` : ""}"`;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" class="ui-chart-svg" viewBox="0 0 ${String(l.width)} ${String(l.height)}" width="${String(l.width)}" height="${String(l.height)}" role="img" font-size="${String(FONT_PX)}" font-family="inherit" ${name}>`,
  ];
  if (interactive) return out;
  out.push(`<title id="${titleId}">${esc(spec.title)}</title>`);
  if (hasDesc) out.push(`<desc id="${descId}">${esc(summary)}</desc>`);
  return out;
}

/**
 * Where the hover box of a point goes, px inside the plot: beside the point and above it, moved down at the top edge.
 * With no room on either side it is centred, above the point or else below it. It never passes an edge of the plot.
 */
export function placeTip(at: Pick<ChartPoint, "px" | "py">, tip: { width: number; height: number }, plot: { width: number; height: number }): { left: number; top: number } {
  const clamp = (v: number, max: number): number => Math.max(Math.min(v, max), 0);
  const before = at.px - 12 - tip.width;
  const after = at.px + 12;
  const above = at.py - 8 - tip.height;
  const fitsAfter = after + tip.width <= plot.width;
  if (before >= 0 || fitsAfter) {
    const left = before >= 0 && (at.px > plot.width / 2 || !fitsAfter) ? before : after;
    return { left, top: clamp(above, plot.height - tip.height) };
  }
  return { left: clamp(at.px - tip.width / 2, plot.width - tip.width), top: above >= 0 ? above : clamp(at.py + 12, plot.height - tip.height) };
}

/** Draw a chart: the SVG, the data table, the focusable points and the legend, plus warnings over the point budget. */
export function renderChart(spec: ChartSpec, rows: readonly ChartRow[], options: ChartOptions = {}): ChartResult {
  const m = buildModel(spec, rows, options);
  const l = buildLayout(m, options);
  const out = svgOpen(spec, l, m.interactive);
  if (!m.categorical) out.push(`<clipPath id="${l.prefix}-clip"><rect x="${r2(l.left)}" y="${r2(l.top)}" width="${r2(l.plotW)}" height="${r2(l.plotH)}"/></clipPath>`);
  out.push(...drawLegend(m, l), ...drawAxes(m, l));
  let draw = m.isBar ? drawBars : drawPoints;
  if (spec.kind === "stacked-area") draw = drawAreas;
  const marks = draw(m, l);
  out.push(`<g class="ui-chart-marks"${m.categorical ? "" : ` clip-path="url(#${l.prefix}-clip)"`}>`, ...drawColumns(m, l), ...marks.out);
  const labels = drawLabels(m, l, marks.points);
  out.push(...(labels.length === 0 ? ["</g></svg>"] : ["</g>", ...labels, "</svg>"]));

  const warnings: string[] = [];
  if (m.data.length > POINT_BUDGET) {
    warnings.push(`${String(m.data.length)} marks is over the budget of ${String(POINT_BUDGET)}: aggregate the data, or use a canvas chart library (ECharts, uPlot) for a dense chart.`);
  }
  if (m.isStack && m.data.some((d) => d.y < 0)) warnings.push("A stacked chart needs values of 0 or more: use a line or grouped bars.");
  const result: ChartResult = {
    svg: out.join("\n"),
    table: buildTable(m, rows),
    points: marks.points,
    legend: m.seriesNames.map((name, i) => ({ series: name, token: tokenOf(i), colour: seriesColour(i), hidden: m.hidden.has(name) })),
    warnings,
    plot: { left: l.left, top: l.top, width: l.plotW, height: l.plotH },
  };
  if (m.xDomain !== undefined) result.xDomain = m.xDomain;
  if (m.xScale !== undefined) result.xShown = [m.xScale.lo, m.xScale.hi];
  return result;
}
