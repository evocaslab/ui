import type { CardSize, Density, ListPrefs, RowHeight, ViewMode } from "./listPrefs";

/**
 * A setting of the layout options group that a layout can declare. `columns` is the column chooser, `density` the
 * density toggle, `cardSize` the card size select, `rowHeight` the row height select (also needs
 * `definition.table.rowHeights`), `sort` the sort field select (needs sortable columns), `groupBy` the "Group by"
 * select (needs `definition.groupBy`). Named sorts (`definition.sorts`) show in every layout, as without a registry.
 */
export type ListLayoutOption = "columns" | "density" | "cardSize" | "rowHeight" | "sort" | "groupBy";

/**
 * A layout of a list as data (`ListDefinition.layouts`): its id (a built-in layout the list offers, or the id of one
 * of `definition.views`), an optional label and icon, and the settings it supports. The toolbar's layout group shows
 * one button per registered layout, and its options group only what the current layout declares. Later slices add
 * joined layouts (`kind`, `parts`, `detail`); the shape stays open for them.
 */
export interface ListLayout {
  id: ViewMode;
  /** The button text; absent for a built-in layout, which uses its translated name (`viewTable`, `viewCards`, …). */
  label?: string;
  /** A short glyph shown before the label. */
  icon?: string;
  options: readonly ListLayoutOption[];
}

/** A typed layout entry: `defineListLayout({ id: "table", options: ["columns", "density"] })`. */
export function defineListLayout(layout: ListLayout): ListLayout {
  return layout;
}

/** The table: columns, density, row height and group by. */
export const tableLayout = defineListLayout({ id: "table", options: ["columns", "density", "rowHeight", "groupBy"] });
/** The cards: card size, a sort field (cards have no column headers) and group by. */
export const cardsLayout = defineListLayout({ id: "cards", options: ["cardSize", "sort", "groupBy"] });
/** The rows: hairlines, no box per row, density, a sort field and group by. */
export const rowsLayout = defineListLayout({ id: "rows", options: ["density", "sort", "groupBy"] });
/** The default registry: table and cards. */
export const defaultListLayouts: readonly ListLayout[] = [tableLayout, cardsLayout];

/** The options layout `id` declares in `layouts`; an id the registry lacks declares none. */
export function layoutOptions(layouts: readonly ListLayout[], id: ViewMode): ReadonlySet<ListLayoutOption> {
  return new Set(layouts.find((layout) => layout.id === id)?.options ?? []);
}

/** The layout option values a saved view keeps (only those the saved layout declares). */
export interface SavedLayoutOptions {
  density?: Density;
  cardSize?: CardSize;
  rowHeight?: RowHeight;
}

/** The current values of the options layout `id` declares, for a saved view. */
export function savedOptionsOf(layouts: readonly ListLayout[], id: ViewMode, prefs: ListPrefs): SavedLayoutOptions {
  const declared = layoutOptions(layouts, id);
  const options: SavedLayoutOptions = {};
  if (declared.has("density")) options.density = prefs.density;
  if (declared.has("cardSize")) options.cardSize = prefs.cardSize;
  if (declared.has("rowHeight")) options.rowHeight = prefs.rowHeight;
  return options;
}
