/** A list page as data: columns, filters, sort, row and bulk actions. One definition drives every view. */
import type { ListLayout } from "./listLayouts";
import type { ViewMode } from "./listPrefs";

export type SortDirection = "asc" | "desc";

export interface ListColumn<R> {
  key: string;
  label: string;
  /** Reactive label getter (re-evaluated on a language switch); wins over `label` when set. */
  labelText?: () => string;
  /** A short description of the column (what it holds, how it sorts): an info button by its header and its sort choice. */
  help?: string;
  /** The cell text; defaults to `String(row[key])`. Views may override the cell with a slot. */
  value?: (row: R) => string;
  /**
   * What the column sorts by when the rows are sorted here (`applyListQuery`), when it differs from the shown `value`:
   * an ISO date for a date shown formatted, a number for an amount shown with its unit. Absent: the shown `value`.
   */
  sortValue?: (row: R) => string | number;
  /**
   * What a filter with this column's key compares and a facet counts, when it differs from the shown `value`: an id
   * (several for a multi-valued field), so the URL keeps `f.place=12` while the cell shows the place name. The search
   * still reads the shown text. Absent: the shown `value`.
   */
  filterValue?: (row: R) => string | readonly string[];
  sortable?: boolean;
  /** `end` aligns the header and the cells at the end edge, with tabular figures (amounts, counts); table layout. */
  align?: "start" | "end";
  /** Shown in the column chooser's default set; `false` starts hidden. */
  visible?: boolean;
  /** The first column is the row's name in cards and boards and cannot be hidden. */
  pinned?: boolean;
  /**
   * With `table.sticky`: the column stays in view at the start (left in a left-to-right page) or the end edge while the
   * table scrolls sideways. The user can change it in the column chooser (kept in `prefs.pins`).
   */
  stick?: ColumnPin;
  /**
   * Inline edit in the table (`UiListView`): an edit button in the cell (or a double-click on it) opens an editor of
   * this kind; Enter saves, Escape cancels. The page saves: the engine only calls `save` and shows busy and errors.
   */
  edit?: CellEdit<R>;
  /**
   * An extra column: the table shows it only when the list's own box is at least this many CSS pixels wide. Cards show
   * it at any width, so nothing is reachable only on a wide screen.
   */
  fromWidth?: number;
}

/** A plain-text editor; `value` reads the row's current text (default `String(row[key])`). */
export interface TextCellEdit<R> {
  kind: "text";
  value?: (row: R) => string;
  /** Store the new value; a rejection shows its user-facing cause (`userCause`) in the cell and keeps the editor open. */
  save: (row: R, value: string) => Promise<void>;
}

/** A choice of one option; `value` reads the row's current option value (default `String(row[key])`). */
export interface EnumCellEdit<R> {
  kind: "enum";
  options: readonly FilterOption[];
  value?: (row: R) => string;
  save: (row: R, value: string) => Promise<void>;
}

/** A yes/no checkbox; `value` reads the row's current state (default `row[key] === true`). */
export interface BooleanCellEdit<R> {
  kind: "boolean";
  value?: (row: R) => boolean;
  save: (row: R, value: boolean) => Promise<void>;
}

/** How a column is edited in place. Undo saves the previous value through the same `save`. */
export type CellEdit<R> = TextCellEdit<R> | EnumCellEdit<R> | BooleanCellEdit<R>;

/** Where a column is pinned in a `table.sticky` table: the start edge, the end edge, or not at all. */
export type ColumnPin = "start" | "end" | "none";

/** Opt-in table features of `UiListView` (`ListDefinition.table`); without them the table renders as before. */
export interface ListTableOptions {
  /**
   * The table scrolls in its own box (at most `--ui-list-table-max-h` high, default 70vh) with a sticky header and a
   * sticky first column (the select and expand columns too); columns with `stick` (or pinned by the user) stay at
   * their edge, and the column chooser offers a pin choice per column.
   */
  sticky?: boolean;
  /** A drag handle on each header's end edge sets the column width; the handle is a focusable separator (arrow keys). */
  resize?: boolean;
  /** Row height presets (compact: one line, normal, relaxed) beside the density toggle, kept in `prefs.rowHeight`. */
  rowHeights?: boolean;
  /**
   * Row actions as one "⋮" menu per row, named with the row; destructive actions come last, set apart, and are
   * confirmed (`useConfirm`, shown by `UiConfirmHost`) before they run.
   */
  actionsMenu?: boolean;
  /**
   * With `sticky`: render only the rows in view (and a few around them) when the shown rows exceed this count; default
   * 500, 0 turns it off. Rows should have one height (a `compact` row height keeps them on one line).
   */
  virtualAbove?: number;
}

export interface FilterOption {
  value: string;
  label: string;
}

/** Fetches a filter's options (for example units or authors from the server); keep one function per filter. */
export type FilterOptionsLoader = () => Promise<readonly FilterOption[]>;

/** A filter's options: the list itself, or a loader that fetches it once, when it is first needed. */
export type FilterOptions = readonly FilterOption[] | FilterOptionsLoader;

export interface ListFilter {
  key: string;
  label: string;
  /** A short description of what the filter matches: an info button (`UiHelpHint`) by its label in the filters panel. */
  help?: string;
  /**
   * `text` holds one string, `select` one option, `multi` several options, `bool` "1" or nothing, `date-range` one
   * token of `resolveDateRange` ("last-7d", "this-month", "2024-01-01..2024-01-31"): the URL and saved views keep the
   * token, the app resolves it to days when it queries.
   */
  kind: "text" | "select" | "multi" | "bool" | "date-range";
  /**
   * The choices, or a loader that fetches them: it runs once, lazily (when the filters panel opens, or when a value of
   * this filter is active and its chip needs a label), and the panel shows a loading line, then the options or an
   * error with "Try again". Until they arrive, values from the URL are kept unchecked and chips show the raw value.
   */
  options?: FilterOptions;
  /**
   * `select` and `multi` only: the panel shows each option with its count (from `ListSource.facets`, or `facetCounts`),
   * sorted by count, and a click cycles off, is, is not, off.
   */
  facet?: boolean;
  /**
   * `select` and `multi` only: offers a "none" option (value `NONE_VALUE`) that stands for rows whose field is empty;
   * it can be chosen or excluded like any option and is counted with the facets.
   */
  none?: boolean;
  /** `false` keeps this filter out of saved views (and ignores it when one is applied); default true. */
  saveable?: boolean;
  /**
   * The layouts (`list.view`) this filter works in; absent means every layout. In another layout the filter is hidden
   * from the panel and the chips (not greyed), `list.filterApplies(key)` is false so the app leaves it out of its
   * query, and its value is kept for when the user comes back.
   */
  modes?: readonly string[];
  /** `date-range` only: the relative tokens the menu offers; default the nine of `DEFAULT_DATE_PRESETS`. */
  presets?: readonly string[];
}

/** The value of the "none" option of a filter with `none: true`: rows whose field is empty. */
export const NONE_VALUE = "__none__";

/** A one-click chip above the table: it sets the filters it names, and a second click clears them. */
export interface QuickFilter {
  key: string;
  label: string;
  /** A short description of what the chip shows: an info button (`UiHelpHint`) after the chip. */
  help?: string;
  /** Filter key -> values to choose ("is"). */
  filters?: Readonly<Record<string, readonly string[]>>;
  /** Filter key -> values to exclude ("is not"). */
  exclude?: Readonly<Record<string, readonly string[]>>;
}

export interface RowAction<R> {
  key: string;
  label: string;
  /** Hidden when it does not apply to this row. */
  when?: (row: R) => boolean;
  destructive?: boolean;
  /**
   * Ask before `run`: `true` asks "{action}: {row}?", a string is the question. In the actions menu
   * (`table.actionsMenu`) a destructive action always asks.
   */
  confirm?: boolean | string;
  run: (row: R) => void;
}

export interface BulkAction {
  key: string;
  label: string;
  destructive?: boolean;
  /**
   * Receives what the selection stands for: explicit ids, or "all matching" with the exclusions. Return (or resolve
   * to) a `BulkResult` and the list shows a summary (done, failed and why) with Undo when `undo` is set; a rejection
   * shows as one failure. Any other return value keeps the old behaviour: no summary. (Typed `unknown` so an action
   * written before results existed, returning whatever its last call returns, still fits.)
   */
  run: (target: SelectionTarget) => unknown;
  /** Reverse a finished run (the Undo button of the summary); gets the same target and the run's result. */
  undo?: (target: SelectionTarget, result: BulkResult) => unknown;
}

/** What a bulk action did: how many rows it changed and, per row that failed, why (`id` is the row id). */
export interface BulkResult {
  done: number;
  failed?: readonly { id: string; reason: string }[];
}

/** An app-defined layout of a list (`ListDefinition.views`); `icon` is a short glyph shown before the label. */
export interface ListViewOption {
  id: string;
  label: string;
  icon?: string;
  /**
   * A side panel (list plus a pane beside it): `UiListView` shows the table and renders the `view-<id>` slot beside
   * it as a pane, with the props of the map pane (`rows`, `list`, `activeId`, `hoveredId`, `select`, `hover`); a row
   * click sets `activeId`, so the pane can show that row's details. Under 820 px list and pane are two tabs.
   */
  pane?: boolean;
}

/**
 * The layout (`ListPrefs.view`) as a URL key too (`ListDefinition.urlView`). `key` names it (`"view"`); it must differ
 * from the list's own keys (`page`, `q`, `qin`, `sort`, `group`, `size`, `sv`) and its filter keys. `default` picks the
 * layout for a visitor who has none remembered, from the window width in px (for example cards on a phone); a layout
 * the list cannot show is ignored.
 */
export interface ListUrlView {
  key: string;
  default?: (width: number) => ViewMode;
}

export interface ListDefinition<R> {
  /** Names the stored preferences and saved views (`<app>.<screen>`). */
  id: string;
  columns: readonly ListColumn<R>[];
  filters?: readonly ListFilter[];
  /** Fields the user can limit the search to (a "Search in" choice beside the box, `qin=<key>` in the URL). */
  searchIn?: readonly { key: string; label: string }[];
  /**
   * What a filter's URL key starts with: default `f.` (`f.status=a,b`, `f.status_not=c`). `""` writes bare keys
   * (`status=a,b`) for a page whose links already name filters that way; its filter keys must then differ from the
   * list's own keys (`page`, `q`, `qin`, `sort`, `group`, `sv`) and from the page's other query keys.
   */
  urlFilterPrefix?: string;
  /**
   * Put in front of every URL key of this list (`page`, `q`, `qin`, `sort`, `group`, `size`, the `urlView` key, `sv`
   * and the filter keys), so two lists on one route keep apart: `urlPrefix: "inv."` writes `inv.q`, `inv.page`,
   * `inv.f.status`. Default `""`: the plain keys, unchanged.
   */
  urlPrefix?: string;
  /** The `name` of the toolbar's search input (browser autofill history, form checks); default `<id>-q`. */
  searchName?: string;
  /** The URL query key for the search text; default `"q"`. Prefixed by `urlPrefix` when set. */
  searchKey?: string;
  /** First day of the week for the date-range tokens (`this-week`, `week:-1`): 0 = Sunday, 1 = Monday (default). */
  weekStart?: 0 | 1;
  /** IANA time zone ("Europe/Kyiv") that decides what "today" is for the date-range tokens; default the browser's. */
  timeZone?: string;
  /** One-click chips above the table, each with a row count (`quickFilterCounts`, or `ListSource.quickCounts`). */
  quickFilters?: readonly QuickFilter[];
  rowId: (row: R) => string;
  /**
   * The address of a row's own page (for example `(row) => \`/jobs/${row.id}\``). When set, `UiListView` renders the
   * row's primary cell as a real `<a :href="...">` so Ctrl/Cmd+click, middle-click and the browser menu open it in a
   * new tab, while a plain click opens it in place (`row-click`) without reloading.
   */
  rowHref?: (row: R) => string | undefined;
  /** The sort a fresh list starts from: a sortable column with a direction, or a named order (`sorts`, direction `asc`). */
  defaultSort?: { key: string; direction: SortDirection };
  /**
   * Named sort orders beside the column sorts, for orders the server defines rather than one column and a direction
   * (`priority` = status, priority, size, age; `newest`; `oldest`). The View menu's sort control lists them by label,
   * and `sort=<key>` in the URL selects one. A key must differ from the column keys. A named order is held in
   * `ListQuery.sort` as `{ key, direction: "asc" }` with no `then` levels: the source passes `query.sort.key` to the server.
   */
  sorts?: readonly ListNamedSort[];
  /**
   * The app's first-visit view: applied when the URL holds none of the list's keys and the user has no default view
   * of their own, and what "Reset to default" returns to then. Filters it names that the definition lacks are ignored.
   */
  defaultQuery?: { q?: string; filters?: Record<string, string[]>; exclude?: Record<string, string[]> };
  pageSize?: number;
  /**
   * Page sizes the user can choose (`UiListPaging`); the choice is remembered per list (`prefs.pageSize`) and
   * `list.pageSize` follows it. Absent: only `pageSize`.
   */
  pageSizes?: readonly number[];
  /**
   * Keeps the chosen page size in the URL as `size=<n>` too, so a link opens with its size; the remembered
   * `prefs.pageSize` is then only the default for a URL without `size=`. A value outside `pageSizes` is ignored.
   */
  urlPageSize?: boolean;
  /**
   * Offers a "Load more" mode next to pages (`UiListPaging`, kept in `prefs.paging`): the list then asks for the first
   * `page * pageSize` rows (`list.range`) and a button loads the next page under the shown rows.
   */
  loadMore?: boolean;
  /** Opt-in table features: sticky header and columns, pins, resize, row heights, actions menu, virtual rows. */
  table?: ListTableOptions;
  /**
   * The keyboard shortcuts of `UiListView` (`/`, `j`/`k`, Enter, `x`, Ctrl/Cmd+A, Escape, `?`), on while focus is in
   * the list and never while typing in a field. `false` turns them all off, for a page that binds those keys itself.
   */
  shortcuts?: boolean;
  /** On a phone (under 600 px) `UiListView` shows the `table` layout as rows (as cards when the app fills only the `card` slot); `false` keeps the table there. */
  phoneCards?: boolean;
  rowActions?: readonly RowAction<R>[];
  /**
   * What a row shows in a dashboard widget (`useListWidget`): the keys of at most 3 columns, the row's name first.
   * Absent: the row's name (the pinned column, else the first) and the next column.
   */
  widget?: { columns: readonly string[] };
  bulkActions?: readonly BulkAction[];
  /**
   * Shows the row checkboxes (and the selection bar with its count) without `bulkActions`, for an app that acts on the
   * picked rows outside the list; read them with `selectedIds(list)`. With `bulkActions` the checkboxes show anyway.
   */
  selectable?: boolean;
  /**
   * Column keys the user may group the rows by (one at a time, the "Group by" choice of the View menu, `group=<key>` in
   * the URL). The table gets a collapsible header row per group, the cards a heading per group, each with its row
   * count. Groups are made from the rows on screen (the page), in the order their first row appears: sort by the same
   * column for one group per value.
   */
  groupBy?: readonly string[];
  /**
   * The `groupBy` column the rows are grouped by when the URL names none; `group=none` then turns grouping off and is
   * the only grouping written. Absent: no groups by default (and `group=none` is never written).
   */
  defaultGroup?: string;
  /** A subtotal for a group's header ("Total 1 200 €"): gets the group's rows on screen and its value. */
  groupSummary?: (rows: readonly R[], group: { key: string; value: string }) => string;
  /** Column whose values become the board's lanes. */
  boardBy?: string;
  /** Offers the `map` and `table+map` layouts; the consumer fills `UiListView`'s `map` slot. */
  map?: boolean;
  /** Offers the `calendar` and `list+calendar` layouts; the consumer fills `UiListView`'s `calendar` slot. */
  calendar?: boolean;
  /**
   * The app's own layouts beside the built-in ones (for example Eisenhower quadrants): each shows as a button in the
   * toolbar's layout group, is kept in the list's prefs like `table` or `cards`, and `UiListView` renders it through
   * its `view-<id>` slot. An id equal to a built-in layout is ignored.
   */
  views?: readonly ListViewOption[];
  /**
   * The layout registry (`defaultListLayouts`, or entries made with `defineListLayout`): the toolbar's layout group
   * shows one button per entry the list can show, in this order, and its options group only the settings the current
   * layout declares; a saved view keeps those settings with the layout. An entry whose id the list cannot show (a map
   * layout without `map`, an id not in `views`) is left out. Absent: the built-in layouts and their fixed options.
   */
  layouts?: readonly ListLayout[];
  /**
   * Keeps the layout in the URL too (`{ key: "view" }` writes `view=cards`), so a link opens with its layout. The URL
   * value wins; the remembered `prefs.view` is only the default for a URL without the key and is never written to it.
   * A value the list cannot show (not a built-in layout it offers, not a `views` id) falls back to that default.
   * Choosing a layout in `UiViewMenu` (`list.setView`) writes both. The layout shown is `list.view`.
   */
  urlView?: ListUrlView;
  /** Bump when a filter is removed or renamed; informs readers of the definition, nothing is migrated by it. */
  schemaVersion?: number;
  /** Old filter key -> current key. A saved view holding an old key keeps its values under the new one. */
  renames?: Readonly<Record<string, string>>;
  /** What a saved view holds besides the saveable filters and the search: `sort: false` leaves the sort out. */
  savedView?: { sort?: boolean };
}

/** A sort order the server defines (`definition.sorts`): `key` goes to the URL and the source, `label` to the menu. */
export interface ListNamedSort {
  key: string;
  label: string;
  /** A short description of the order: an info button (`UiHelpHint`) by the sort control while this order is chosen. */
  help?: string;
}

export interface ListQuery {
  page: number;
  q: string;
  /** The `definition.searchIn` field the search is limited to; absent searches every field. */
  qIn?: string | undefined;
  /**
   * The first sort level: a sortable column, or a named order of `definition.sorts` (then always `direction: "asc"`
   * and no `then`); null for no sort.
   */
  sort: { key: string; direction: SortDirection } | null;
  /** Further sort levels after `sort` (shift-click on a header); empty or absent for a single-level sort. */
  then?: { key: string; direction: SortDirection }[] | undefined;
  /** Filter key -> chosen values (one for text/select/bool). Empty arrays are never stored. */
  filters: Record<string, string[]>;
  /** Filter key -> values the rows must not have ("is not"; `select` and `multi`). Empty arrays are never stored. */
  exclude?: Record<string, string[]> | undefined;
  /**
   * The `definition.groupBy` column the rows are grouped by (`group=` in the URL, else `definition.defaultGroup`);
   * absent shows no groups.
   */
  group?: string | undefined;
  /** Rows per page from `size=` (only with `definition.urlPageSize`); absent uses the remembered page size. */
  size?: number | undefined;
  /** The layout from the `definition.urlView` key (only with that option); absent shows the remembered `prefs.view`. */
  view?: ViewMode | undefined;
}

export type SelectionTarget =
  | { mode: "ids"; ids: string[] }
  | { mode: "matching"; query: ListQuery; excluded: string[] };

/** A column's display label: `labelText()` when set (reactive on a language switch), else `label`. */
export function columnLabel<R>(column: Pick<ListColumn<R>, "label" | "labelText">): string {
  return column.labelText !== undefined ? column.labelText() : column.label;
}

/** Identity helper so a definition infers its row type. */
export function defineList<R>(definition: ListDefinition<R>): ListDefinition<R> {
  return definition;
}
