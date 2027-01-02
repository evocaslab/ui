// A dashboard as data: which widgets an app allows, what a person saved, and how the widgets fill the grid
// (docs/design/dashboards.md). Pure functions, no DOM.
import type { DashboardControlsDefinition } from "./period";

/** A preferred width; the row packing may give a widget more, never less. */
export type WidgetSize = "s" | "m" | "l" | "full";

/** A widget the app allows. Figures and blocks never share a row, so a figure is not stretched to a chart's height. */
export interface DashboardWidget {
  id: string;
  title: string;
  kind: "figure" | "block";
  sizes: readonly WidgetSize[];
  size: WidgetSize;
  /** Not shown by the app's own layout; a person may add it. */
  hidden?: boolean;
}

/** The app's widgets; their order is the app's default layout. */
export interface DashboardDefinition {
  id: string;
  widgets: readonly DashboardWidget[];
  /** Set it to give the dashboard one period and comparison for all widgets. */
  controls?: DashboardControlsDefinition;
}

/** What a person arranged: ids and sizes only. */
export interface DashboardLayout {
  v: 1;
  items: readonly { id: string; size: WidgetSize; hidden?: boolean }[];
}

export interface PlacedWidget {
  widget: DashboardWidget;
  size: WidgetSize;
}

export interface ResolvedDashboard {
  placed: PlacedWidget[];
  /** Saved ids the app does not know: not drawn, and kept in the saved layout. */
  unknown: string[];
}

/** The widgets to draw: the app's own layout, or a saved one (a widget the saved one does not name stays out). */
export function resolveLayout(definition: DashboardDefinition, layout?: DashboardLayout): ResolvedDashboard {
  if (layout === undefined) {
    return { placed: definition.widgets.filter((w) => w.hidden !== true).map((widget) => ({ widget, size: widget.size })), unknown: [] };
  }
  const known = new Map(definition.widgets.map((w) => [w.id, w]));
  const seen = new Set<string>();
  const out: ResolvedDashboard = { placed: [], unknown: [] };
  for (const item of layout.items) {
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    const widget = known.get(item.id);
    if (widget === undefined) out.unknown.push(item.id);
    else if (item.hidden !== true) out.placed.push({ widget, size: widget.sizes.includes(item.size) ? item.size : widget.size });
  }
  return out;
}

interface Grid {
  from: number;
  columns: number;
  spans: Record<WidgetSize, number>;
}

const NARROW: Grid = { from: 0, columns: 1, spans: { s: 1, m: 1, l: 1, full: 1 } };
/** By the dashboard's own width in px, widest first. */
const GRIDS: readonly Grid[] = [
  { from: 1600, columns: 12, spans: { s: 2, m: 4, l: 6, full: 12 } },
  { from: 1100, columns: 12, spans: { s: 3, m: 4, l: 8, full: 12 } },
  { from: 600, columns: 6, spans: { s: 3, m: 6, l: 6, full: 6 } },
];

export function gridFor(width: number): Grid {
  return GRIDS.find((g) => width >= g.from) ?? NARROW;
}

/**
 * The columns each widget takes, in order: a row closes when the next widget does not fit or its kind changes, and the
 * columns left over are shared across the row one by one. Every row fills the grid, so there are no holes, and the
 * order on screen is the order in the markup (unlike `grid-auto-flow: dense`).
 */
export function packRows(items: readonly PlacedWidget[], width: number): number[] {
  const grid = gridFor(width);
  const spans: number[] = [];
  let row: number[] = [];
  let used = 0;
  let kind: DashboardWidget["kind"] | undefined;
  const close = (): void => {
    for (let spare = grid.columns - used, i = 0; spare > 0 && row.length > 0; spare -= 1, i += 1) {
      const index = row[i % row.length] ?? 0;
      spans[index] = (spans[index] ?? 0) + 1;
    }
    row = [];
    used = 0;
  };
  items.forEach((item, index) => {
    const span = grid.spans[item.size];
    if (row.length > 0 && (used + span > grid.columns || item.widget.kind !== kind)) close();
    spans[index] = span;
    row.push(index);
    used += span;
    kind = item.widget.kind;
  });
  close();
  return spans;
}

type Item = DashboardLayout["items"][number];

/**
 * The layout to edit: the saved one, or the app's, with every widget of the app named once (one a saved layout does not
 * name is added hidden). Ids the app does not know are kept: the widget may return.
 */
export function draftLayout(definition: DashboardDefinition, layout?: DashboardLayout): DashboardLayout {
  const items: Item[] = [];
  const seen = new Set<string>();
  for (const item of layout?.items ?? []) {
    if (!seen.has(item.id)) items.push({ ...item });
    seen.add(item.id);
  }
  for (const w of definition.widgets) {
    if (!seen.has(w.id)) items.push(layout === undefined && w.hidden !== true ? { id: w.id, size: w.size } : { id: w.id, size: w.size, hidden: true });
  }
  return { v: 1, items };
}

/** The app's own layout again; the ids the app does not know stay at the end. */
export function defaultLayout(definition: DashboardDefinition, draft: DashboardLayout): DashboardLayout {
  const known = new Set(definition.widgets.map((w) => w.id));
  return { v: 1, items: [...draftLayout(definition).items, ...draft.items.filter((item) => !known.has(item.id))] };
}

/** The widget one place earlier (`-1`) or later (`1`) among the shown ones; unchanged at the ends. */
export function moveWidget(definition: DashboardDefinition, draft: DashboardLayout, { id, step }: { id: string; step: -1 | 1 }): DashboardLayout {
  const shown = resolveLayout(definition, draft).placed.map((placed) => placed.widget.id);
  const at = shown.indexOf(id);
  const other = shown[at + step];
  if (at < 0 || other === undefined) return draft;
  const items = [...draft.items];
  const from = items.findIndex((item) => item.id === id);
  const to = items.findIndex((item) => item.id === other);
  const a = items[from];
  const b = items[to];
  if (a === undefined || b === undefined) return draft;
  items[from] = b;
  items[to] = a;
  return { v: 1, items };
}

export function resizeWidget(draft: DashboardLayout, id: string, size: WidgetSize): DashboardLayout {
  return { v: 1, items: draft.items.map((item) => (item.id === id ? { ...item, size } : item)) };
}

export function hideWidget(draft: DashboardLayout, id: string): DashboardLayout {
  return { v: 1, items: draft.items.map((item) => (item.id === id ? { ...item, hidden: true } : item)) };
}

/** A hidden widget comes back after the others. */
export function showWidget(draft: DashboardLayout, id: string): DashboardLayout {
  const found = draft.items.find((item) => item.id === id);
  if (found === undefined) return draft;
  const { hidden: _hidden, ...shown } = found;
  return { v: 1, items: [...draft.items.filter((item) => item.id !== id), shown] };
}

/** False for a layout this version cannot read (a newer `v`, or a broken one): it is shown as the app's and not overwritten. */
export function isLayout(value: unknown): value is DashboardLayout {
  if (typeof value !== "object" || value === null) return false;
  const { v, items } = value as { v?: unknown; items?: unknown };
  return v === 1 && Array.isArray(items) && items.every((item: unknown) => typeof item === "object" && item !== null && "id" in item && typeof item.id === "string");
}
