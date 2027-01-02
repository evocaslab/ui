// A dashboard as data: which widgets an app allows, what a person saved, and how the widgets fill the grid
// (docs/design/dashboards.md). Pure functions, no DOM.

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
