import { inject, type InjectionKey } from "vue";

import { dateRangeLabelKey } from "./relativeDates";

/** Every user-visible string of the list components. `{n}`, `{total}` and `{filters}` are filled in by the component. */
export interface ListText {
  search: string;
  searchIn: string;
  searchAllFields: string;
  filters: string;
  clearFilter: string;
  clearAll: string;
  selected: string;
  selectAllMatching: string;
  allMatchingSelected: string;
  clearSelection: string;
  selectRow: string;
  selectPage: string;
  views: string;
  savedViews: string;
  saveView: string;
  viewName: string;
  removeView: string;
  /** "Save current filters" (search and filters only), and a saved filter's accessible name (`{n}` is its name). */
  saveFilter: string;
  savedFilter: string;
  /** The choices in the "Save current view" form: only the search and filters; pin the new view. */
  saveFiltersOnly: string;
  savePinned: string;
  density: string;
  comfortable: string;
  compact: string;
  columns: string;
  viewTable: string;
  viewCards: string;
  viewRows: string;
  viewBoard: string;
  viewMap: string;
  viewTableMap: string;
  paneList: string;
  paneMap: string;
  viewCalendar: string;
  viewListCalendar: string;
  paneCalendar: string;
  layout: string;
  actions: string;
  loading: string;
  empty: string;
  noResults: string;
  noResultsFor: string;
  error: string;
  retry: string;
  noLane: string;
  widgetFilteredBy: string;
  /** A widget's list: no rows, the count as a screen reader hears it, the link to the full page (with and without a count). */
  widgetEmpty: string;
  widgetTotal: string;
  widgetViewAll: string;
  widgetViewList: string;
  /** When a widget's rows were loaded, and the same after a refresh that failed (`{time}`). */
  widgetUpdated: string;
  widgetNotUpdated: string;
  columnsReset: string;
  /** The toolbar's chooser of the filters the filters panel shows, and its reset. */
  shownFilters: string;
  shownFiltersReset: string;
  /** The chooser's name while some filters are hidden (`{n}` is how many). */
  moreFilters: string;
  /** Names of the buttons that move a shown column one place up or down in `UiColumnsMenu` (`{n}` is the column). */
  columnMoveUp: string;
  columnMoveDown: string;
  sortBy: string;
  sortAdd: string;
  groupFind: string;
  groupOrder: string;
  groupViews: string;
  groupLayout: string;
  groupLayoutOptions: string;
  viewMenu: string;
  filtersActive: string;
  filtersTitle: string;
  /** The word before an "is not" value in chips and the no-results message ("not Corps A"). */
  filterNot: string;
  /** Spoken state of a facet option: chosen ("is") and excluded ("is not"). */
  /** The label of the "none" option (rows with an empty value) of a filter with `none`, and in its chip. */
  filterNone: string;
  /** A filter whose options load (`ListFilter.options` as a loader): while loading, and when the load failed. */
  filterOptionsLoading: string;
  filterOptionsError: string;
  /** Name of the group of quick filter chips. */
  quickFilters: string;
  facetIs: string;
  facetIsNot: string;
  sortRemove: string;
  /** Names of the buttons that move a sort level one place earlier or later (`{n}` is the field). */
  sortMoveEarlier: string;
  sortMoveLater: string;
  sortFlipToAsc: string;
  sortFlipToDesc: string;
  sortAscending: string;
  sortDescending: string;
  moreActions: string;
  opensInNewTab: string;
  confirmRemoveView: string;
  confirmRemove: string;
  cancel: string;
  noSavedViews: string;
  setDefaultView: string;
  clearDefaultView: string;
  defaultView: string;
  /** Toast after removing the default view; `{from}` is the removed one, `{to}` the new default. */
  defaultMoved: string;
  /** The "Manage views" dialog; `{n}` is a view's name. */
  manageViews: string;
  viewAddCount: string;
  viewAddRows: string;
  viewAdded: string;
  viewNotAdded: string;
  widgetViewGone: string;
  rename: string;
  duplicate: string;
  renameView: string;
  duplicateView: string;
  newViewName: string;
  viewNameTaken: string;
  /** The name a copy starts with. */
  copyName: string;
  viewRemoved: string;
  viewDuplicated: string;
  viewRenamed: string;
  /** Said after a move; `{i}` is the new place, `{total}` the count. */
  viewMoved: string;
  viewScope: string;
  scopePrivate: string;
  scopeShared: string;
  viewSharedBy: string;
  viewReadOnly: string;
  resetToDefault: string;
  droppedFilters: string;
  updateView: string;
  viewModified: string;
  /** "Revert" on the modified badge: put the saved view back. */
  revertView: string;
  /** What differs from the saved view, listed in the modified badge. */
  changeSearch: string;
  changeSort: string;
  changeFilters: string;
  changeLayout: string;
  changeRefresh: string;
  moveColumnUp: string;
  moveColumnDown: string;
  columnWidth: string;
  /** What an empty width field shows. */
  columnWidthAuto: string;
  dismiss: string;
  exportCsv: string;
  exporting: string;
  exportFailed: string;
  /** A failed export whose error carries no user-facing cause. */
  exportFailedGeneric: string;
  /** The export dialog: counting, over a limit (`{n}` rows, `{limit}`), progress (`{done}` of `{total}`), the outcomes. */
  exportCounting: string;
  exportOverLimit: string;
  exportProgress: string;
  exportDownloaded: string;
  /** A server job: its states, the note that it keeps running, the link and its expiry (`{time}`). */
  exportQueued: string;
  exportRunning: string;
  exportReady: string;
  exportCancelled: string;
  exportExpired: string;
  exportServerNote: string;
  exportDownload: string;
  exportExpires: string;
  /** The Exports menu of recent jobs, its delete button, and the notice of a job that finished in a hidden tab. */
  exports: string;
  exportDelete: string;
  exportFinished: string;
  close: string;
  /** "Copy rows" (the selected or shown rows as a tab-separated table) and what follows the click. */
  copyRows: string;
  rowsCopied: string;
  rowsCopyFailed: string;
  /** "Copy link" to the exact current view, and what follows the click. */
  copyLink: string;
  linkCopied: string;
  linkCopyFailed: string;
  /** Shown when a shared link named a saved view (`{n}` is its name). */
  sharedView: string;
  /** The error state with the cause (`{error}` is the message). */
  errorCause: string;
  refreshing: string;
  /** The stale marker after a skipped or failed automatic refresh, and its button. */
  stale: string;
  /** Shown instead of the stale marker once automatic refreshing paused after repeated failures; its button is `retry`. */
  paused: string;
  refresh: string;
  dateAny: string;
  dateToday: string;
  dateYesterday: string;
  dateLastDays: string;
  dateLastWeeks: string;
  dateNextWeek: string;
  dateWeeksAgo: string;
  dateWeeksAhead: string;
  dateNextMonth: string;
  dateMonthsAgo: string;
  dateMonthsAhead: string;
  dateThisWeek: string;
  datePrevWeek: string;
  dateThisMonth: string;
  datePrevMonth: string;
  dateThisYear: string;
  dateCustom: string;
  dateFrom: string;
  dateTo: string;
  dateIncludesToday: string;
  /** The row height presets of a table (`table.rowHeights`): the select's name and its three options. */
  rowHeight: string;
  rowHeightCompact: string;
  rowHeightNormal: string;
  rowHeightRelaxed: string;
  /** The card size of the cards layout (a layout that declares `cardSize`): the select's name and its three options. */
  cardSize: string;
  cardSizeSmall: string;
  cardSizeMedium: string;
  cardSizeLarge: string;
  /** The pin choice of a column in a sticky table (`{n}` is the column) and its options. */
  pinColumn: string;
  pinNone: string;
  pinStart: string;
  pinEnd: string;
  /** The resize handle of a column header (`{n}` is the column); its title names the keys. */
  resizeColumn: string;
  resizeHint: string;
  /** The header of the expand column, and its button per row (`{n}` is the row's name). */
  details: string;
  showDetails: string;
  hideDetails: string;
  /** The "⋮" actions menu of a row (`{n}` is the row's name). */
  rowActionsFor: string;
  /** The question before a confirmed row action (`{action}` and the row's name `{n}`). */
  confirmRowAction: string;
  /** `UiListPaging`: the mode switch, the "Load more" button and how many rows are shown. */
  paging: string;
  pagingPages: string;
  loadMore: string;
  /** The button under a long list of cards; `{n}` is how many more it draws. */
  showMore: string;
  rowsShown: string;
  rowsShownNoTotal: string;
  /** Phone toolbar: the button that shows the controls folded away beside search and Filters. */
  moreControls: string;
  /** The shortcut list (`?`): its title and one line per shortcut. */
  shortcutsTitle: string;
  keySearch: string;
  keyRows: string;
  keyOpen: string;
  keySelect: string;
  keyRange: string;
  keySelectPage: string;
  keyEscape: string;
  keyHelp: string;
  /** Grouping: the "Group by" choice, its "no groups" option, and the row count in a group's header (`{count}`). */
  groupBy: string;
  groupNone: string;
  groupRows: string;
  /** Inline edit: the cell's edit button (`{column}`, row `{n}`), Save, the error, and the notice after a save. */
  editCell: string;
  save: string;
  cellSaveFailed: string;
  cellSaved: string;
  /** Bulk actions: summaries (`{action}`, `{done}`, `{failed}`), a failed run (`{error}`), the busy word. */
  bulkDone: string;
  bulkDoneFailed: string;
  bulkFailed: string;
  working: string;
  /** The notice after a change: Undo, the result of undo, and the generic reason when the page gave none. */
  undo: string;
  changeUndone: string;
  undoFailed: string;
  changeFailed: string;
  /**
   * The pins bar (`UiPinnedLinks`): its name; a pin's menu, rename field, moves and unpin (`{n}` is the pin); a pin
   * that can no longer open (`{n}` is the pin); the notice (`{n}` is how many) and its action.
   */
  pinsBar: string;
  pinMenu: string;
  pinRename: string;
  pinRenameField: string;
  pinMoveEarlier: string;
  pinMoveLater: string;
  pinUnpin: string;
  pinGone: string;
  pinsGone: string;
  pinsRemoveGone: string;
  /** The saved views menu's pin button of a view ({n}: the view's name). */
  pinView: string;
  unpinView: string;
  /** The pin button of a list page's heading ({n}: the page's title). */
  pinPage: string;
  unpinPage: string;
  /** Saves the current search, sort and filters as a view and pins it. */
  saveViewAndPin: string;
  /** Why no pin can be added ({n}: the most pins a user may keep). */
  pinsFull: string;
}

export const DEFAULT_LIST_TEXT: ListText = {
  search: "Search",
  searchIn: "Search in",
  searchAllFields: "All fields",
  filters: "Filters",
  clearFilter: "Remove filter {filters}",
  clearAll: "Clear all filters",
  selected: "{n} selected",
  selectAllMatching: "Select all {total} matching",
  allMatchingSelected: "All {n} matching selected",
  clearSelection: "Clear selection",
  selectRow: "Select {n}",
  selectPage: "Select this page",
  views: "Saved views",
  savedViews: "Apply a saved view",
  saveView: "Save current view",
  viewName: "View name",
  removeView: "Remove view {n}",
  saveFilter: "Save current filters",
  savedFilter: "Saved filter: {n}",
  saveFiltersOnly: "Only search and filters",
  savePinned: "Pin this view",
  density: "Density",
  comfortable: "Comfortable",
  compact: "Compact",
  columns: "Columns",
  viewTable: "Table",
  viewCards: "Cards",
  viewRows: "Rows",
  viewBoard: "Board",
  viewMap: "Map",
  viewTableMap: "Table and map",
  paneList: "List",
  paneMap: "Map",
  viewCalendar: "Calendar",
  viewListCalendar: "List and calendar",
  paneCalendar: "Calendar",
  layout: "Layout",
  actions: "Actions",
  loading: "Loading",
  empty: "Ready for your first item.",
  noResults: "No match yet",
  noResultsFor: "No match for {filters} yet. Try fewer words or clear the filters.",
  error: "The list could not be loaded.",
  retry: "Try again",
  noLane: "(none)",
  widgetFilteredBy: "Filtered by {filters}",
  widgetEmpty: "Nothing here right now.",
  widgetTotal: "Total: {n}",
  widgetViewAll: "View all {n}",
  widgetViewList: "View all",
  widgetUpdated: "Updated {time}",
  widgetNotUpdated: "Not updated since {time}",
  columnsReset: "Reset columns",
  shownFilters: "Shown filters",
  shownFiltersReset: "Reset shown filters",
  moreFilters: "More filters ({n})",
  columnMoveUp: "Move {n} up",
  columnMoveDown: "Move {n} down",
  sortBy: "Sort by",
  sortAdd: "Add sort level",
  groupFind: "Find",
  groupOrder: "Order",
  groupViews: "Views",
  groupLayout: "Layout",
  groupLayoutOptions: "Layout options",
  viewMenu: "View",
  filtersActive: "{n} active",
  filtersTitle: "Filters",
  filterNot: "not",
  filterNone: "none",
  filterOptionsLoading: "Loading options…",
  filterOptionsError: "The options could not be loaded.",
  quickFilters: "Quick filters",
  facetIs: "included",
  facetIsNot: "excluded",
  sortRemove: "Remove sort {n}",
  sortMoveEarlier: "Move {n} earlier",
  sortMoveLater: "Move {n} later",
  sortFlipToAsc: "{n}: change to ascending",
  sortFlipToDesc: "{n}: change to descending",
  sortAscending: "ascending",
  sortDescending: "descending",
  moreActions: "More actions",
  opensInNewTab: "(opens in a new tab)",
  confirmRemoveView: "Remove view {n}?",
  confirmRemove: "Remove",
  cancel: "Cancel",
  noSavedViews: "Saved views will appear here.",
  setDefaultView: "Set {n} as default",
  clearDefaultView: "Stop using {n} as default",
  defaultView: "Default view",
  defaultMoved: "{from} was the default view; {to} is now the default",
  manageViews: "Manage views",
  viewAddCount: "Add count to dashboard",
  viewAddRows: "Add top rows to dashboard",
  viewAdded: "“{n}” is on the dashboard.",
  viewNotAdded: "“{n}” could not be added to the dashboard.",
  widgetViewGone: "The view “{n}” was removed.",
  rename: "Rename",
  duplicate: "Duplicate",
  renameView: "Rename view {n}",
  duplicateView: "Duplicate view {n}",
  newViewName: "New name for {n}",
  viewNameTaken: "A view named {n} already exists",
  copyName: "{n} (copy)",
  viewRemoved: "View {n} removed",
  viewDuplicated: "Copy {n} added",
  viewRenamed: "Renamed to {n}",
  viewMoved: "{n}: position {i} of {total}",
  viewScope: "Who can see {n}",
  scopePrivate: "Only me",
  scopeShared: "Shared: {target}",
  viewSharedBy: "Shared by {owner}",
  viewReadOnly: "{n} is shared by {owner} and read-only. Save under another name.",
  resetToDefault: "Reset to default",
  droppedFilters: "{count} filter value(s) from {n} no longer exist and were left out.",
  updateView: "Update view",
  viewModified: "Modified",
  revertView: "Revert",
  changeSearch: "search",
  changeSort: "sort",
  changeFilters: "filters",
  changeLayout: "layout",
  changeRefresh: "auto-refresh",
  moveColumnUp: "Move {n} up",
  moveColumnDown: "Move {n} down",
  columnWidth: "Width of {n} in pixels (empty: automatic)",
  columnWidthAuto: "auto",
  dismiss: "Dismiss",
  exportCsv: "Export CSV",
  exporting: "Exporting…",
  exportFailed: "The export failed: {error}",
  exportFailedGeneric: "The export failed.",
  exportCounting: "Counting rows…",
  exportOverLimit: "{n} rows: over the limit of {limit} rows. Narrow the filters and export again.",
  exportProgress: "{done} of {total} rows",
  exportDownloaded: "Downloaded {n} rows.",
  exportQueued: "Queued",
  exportRunning: "Running",
  exportReady: "Ready",
  exportCancelled: "Cancelled",
  exportExpired: "Expired",
  exportServerNote: "The file is built on the server. You can close this; it stays under Exports.",
  exportDownload: "Download",
  exportExpires: "Available until {time}",
  exports: "Exports",
  exportDelete: "Delete",
  exportFinished: "Export ready",
  close: "Close",
  copyRows: "Copy rows",
  rowsCopied: "Rows copied",
  rowsCopyFailed: "The rows could not be copied.",
  copyLink: "Copy link",
  linkCopied: "Link copied",
  linkCopyFailed: "The link could not be copied. Copy it from the address bar.",
  sharedView: "View: {n}",
  errorCause: "The list could not be loaded: {error}",
  refreshing: "Refreshing…",
  stale: "May be out of date",
  paused: "Paused: refresh failed",
  refresh: "Refresh",
  dateAny: "Any time",
  dateToday: "Today",
  dateYesterday: "Yesterday",
  dateLastDays: "Last {n} days",
  dateLastWeeks: "Last {n} weeks",
  dateNextWeek: "Next week",
  dateWeeksAgo: "{n} weeks ago",
  dateWeeksAhead: "In {n} weeks",
  dateNextMonth: "Next month",
  dateMonthsAgo: "{n} months ago",
  dateMonthsAhead: "In {n} months",
  dateThisWeek: "This week",
  datePrevWeek: "Last week",
  dateThisMonth: "This month",
  datePrevMonth: "Last month",
  dateThisYear: "This year",
  dateCustom: "Custom range",
  dateFrom: "From",
  dateTo: "To",
  dateIncludesToday: "A range that ends today includes today.",
  rowHeight: "Row height",
  rowHeightCompact: "Compact",
  rowHeightNormal: "Normal",
  rowHeightRelaxed: "Relaxed",
  cardSize: "Card size",
  cardSizeSmall: "Small",
  cardSizeMedium: "Medium",
  cardSizeLarge: "Large",
  pinColumn: "Pin {n}",
  pinNone: "Not pinned",
  pinStart: "Pin to start",
  pinEnd: "Pin to end",
  resizeColumn: "Resize {n}",
  resizeHint: "Drag, or use the arrow keys; Delete goes back to automatic",
  details: "Details",
  showDetails: "Show details: {n}",
  hideDetails: "Hide details: {n}",
  rowActionsFor: "Actions: {n}",
  confirmRowAction: "{action}: {n}?",
  paging: "Paging",
  pagingPages: "Pages",
  loadMore: "Load more",
  showMore: "Show {n} more",
  rowsShown: "{n} of {total} rows shown",
  rowsShownNoTotal: "{n} rows shown",
  moreControls: "More",
  shortcutsTitle: "Keyboard shortcuts",
  keySearch: "Search",
  keyRows: "Next or previous row",
  keyOpen: "Open the row",
  keySelect: "Select the row",
  keyRange: "Select a range of rows",
  keySelectPage: "Select the page",
  keyEscape: "Close the menu, then clear the selection",
  keyHelp: "Show this list",
  groupBy: "Group by",
  groupNone: "No groups",
  groupRows: "{count} rows",
  editCell: "Edit {column}: {n}",
  save: "Save",
  cellSaveFailed: "Not saved: {error}",
  cellSaved: "Saved {column} of {n}.",
  bulkDone: "{action}: {done} done.",
  bulkDoneFailed: "{action}: {done} done, {failed} failed.",
  bulkFailed: "{action} failed: {error}",
  working: "Working…",
  undo: "Undo",
  changeUndone: "Undone.",
  undoFailed: "Undo failed: {error}",
  changeFailed: "The change could not be saved.",  pinsBar: "Pinned pages",
  pinMenu: "Options: {n}",
  pinRename: "Rename",
  pinRenameField: "New name for {n}",
  pinMoveEarlier: "Move {n} earlier",
  pinMoveLater: "Move {n} later",
  pinUnpin: "Unpin {n}",
  pinGone: "{n} can no longer open",
  pinsGone: "Pins that can no longer open: {n}",
  pinsRemoveGone: "Remove them",
  pinView: "Pin view {n}",
  unpinView: "Unpin view {n}",
  pinPage: "Pin page {n}",
  unpinPage: "Unpin page {n}",
  saveViewAndPin: "Save view and pin",
  pinsFull: "You can keep up to {n} pins",
};

const DATE_TEXT_FIELD: Record<string, keyof ListText> = {
  "dateRange.today": "dateToday",
  "dateRange.yesterday": "dateYesterday",
  "dateRange.lastDays": "dateLastDays",
  "dateRange.lastWeeks": "dateLastWeeks",
  "dateRange.thisWeek": "dateThisWeek",
  "dateRange.prevWeek": "datePrevWeek",
  "dateRange.thisMonth": "dateThisMonth",
  "dateRange.prevMonth": "datePrevMonth",
  "dateRange.thisYear": "dateThisYear",
};

/** The words for a date-range token ("last-7d" -> "Last 7 days"); an explicit range reads "2024-01-01 – 2024-01-31". */
export function describeDateRange(token: string, text: ListText): string {
  const key = dateRangeLabelKey(token);
  if (key === "dateRange.weekOffset" || key === "dateRange.monthOffset") return describeOffset(token, text);
  const field = key === undefined ? undefined : DATE_TEXT_FIELD[key];
  if (field !== undefined) {
    return fmt(text[field], { n: /^last-(\d+)[dw]$/.exec(token)?.[1] ?? "" });
  }
  return token.replaceAll("..", " – ");
}

/** `week:-2` -> "2 weeks ago"; the steps -1, 0 and 1 read as "Last week", "This week" and "Next week". */
function describeOffset(token: string, text: ListText): string {
  const week = token.startsWith("week:");
  const steps = Number(token.slice(token.indexOf(":") + 1));
  const near = { "-1": week ? text.datePrevWeek : text.datePrevMonth, "0": week ? text.dateThisWeek : text.dateThisMonth, "1": week ? text.dateNextWeek : text.dateNextMonth }[String(steps)];
  if (near !== undefined) return near;
  const field = steps < 0 ? (week ? text.dateWeeksAgo : text.dateMonthsAgo) : week ? text.dateWeeksAhead : text.dateMonthsAhead;
  return fmt(field, { n: Math.abs(steps) });
}

export interface ListConfig {
  text?: Partial<ListText>;
}

/** `app.provide(uiListConfigKey, { text: { search: "Пошук" } })` translates every list component. */
export const uiListConfigKey: InjectionKey<ListConfig> = Symbol("uiListConfig");

/** Each text is read when used, so a reactive config changes the language of mounted components. */
export function useListText(): ListText {
  const config = inject(uiListConfigKey, {});
  return new Proxy(DEFAULT_LIST_TEXT, {
    get: (defaults, key: keyof ListText) => config.text?.[key] ?? defaults[key],
  });
}

/** Fill `{name}` placeholders. */
export function fmt(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => String(values[name] ?? match));
}
