<script setup lang="ts" generic="R">
import "./lists/lists.css";
import { computed, nextTick, onBeforeUnmount, onBeforeUpdate, onMounted, onUpdated, ref, useId, useSlots, useTemplateRef, watch } from "vue";

import { useRoom } from "./layouts/useRoom";
import { columnLabel, type ListColumn, type RowAction } from "./lists/listDefinition";
import type { List } from "./lists/useList";
import { type HighlightPart, highlightParts } from "./lists/highlight";
import { groupRows, type RowGroup } from "./lists/listGroups";
import { listKeyAction } from "./lists/listKeys";
import { appViews, isBuiltinView, isPaneView, MAX_COLUMN_WIDTH, MIN_COLUMN_WIDTH } from "./lists/listPrefs";
import { fmt, useListText } from "./lists/listText";
import { hasSelection } from "./lists/selection";
import { useRovingRowControls } from "./lists/useRovingGroup";
import ListCellEdit from "./lists/ListCellEdit.vue";
import { useConfirm, type Confirm } from "./shell/confirm";
import { formatKeys, useKeyHints } from "./shell/shortcuts";
import UiHelpHint from "./UiHelpHint.vue";
import UiListState from "./UiListState.vue";
import UiRowActions, { type RowActionItem } from "./UiRowActions.vue";
import UiSplit from "./UiSplit.vue";

/**
 * The rows of a list as a table, hairline rows (`rows`), cards or a board (lanes by `definition.boardBy`), chosen by `list.view`.
 * The views `map` (compact list beside the map) and `table+map` (table beside the map) need `definition.map: true` and
 * the `map` slot: the engine brings no map library; the consumer draws the map and its markers from the slot props
 * `rows`, `activeId`, `hoveredId`, `select(id)` and `hover(id | null)`, and a row click or hover and a marker click or
 * hover highlight each other. The rows and the map stand side by side (a `UiSplit`: a draggable separator, the size
 * remembered per `definition.id`, the map in view while the rows scroll, under a bar `--ui-list-side-top` high) only when
 * both fit the list's own box (784 px); in a narrower box they are two tabs. The views `calendar` (the calendar alone)
 * and `list+calendar` (compact list beside it) need `definition.calendar: true` and fill the `calendar` slot the same way,
 * with the same props: the consumer places the rows on its own calendar.
 * An app view from `definition.views` (id `quadrants`, say) renders through the slot `view-quadrants` with the props
 * `rows` (the visible rows: search, filters, sort and page applied) and `list`; a stored view the definition no longer
 * offers falls back to the table. An app view marked `pane: true` is a side panel (list plus pane): the table renders as
 * usual and the `view-<id>` slot sits beside it with the map pane's props as well (`activeId`, `hoveredId`, `select`,
 * `hover`; a row click sets `activeId`), so the pane can show the clicked row; it stands beside the table like the map.
 * The layout is `list.view` (the URL's with `definition.urlView`, else `list.prefs.view`).
 * The list's one fixed colour (exclude chips, danger buttons, edit errors) is `--ui-list-danger` (then `--ui-danger`,
 * then a red for a light or a dark page); a Vuetify app sets `--ui-list-danger: rgb(var(--v-theme-error))` so it follows the dark theme.
 * The table takes three theme hooks, each unset by default (plain look): `--ui-list-font` (the table's `font`),
 * `--ui-list-row-height` (minimum row height) and `--ui-list-row-hover` (hovered row background). Inside a Vuetify app:
 * `--ui-list-font: 400 0.875rem/1.425 Roboto, sans-serif; --ui-list-row-height: 52px;
 * --ui-list-row-hover: rgba(var(--v-theme-on-surface), var(--v-hover-opacity))`.
 * Loading, empty, no-results and error come from `UiListState`. Slots: `map`, `calendar`, `view-<id>` (above), `cell` ({ row, column }), `row` ({ row }), `card` ({ row }),
 * `actions` ({ row }), `expand` ({ row }) and the state slots. In a default table cell the text the search box matched sits in a `<mark>`. The container takes the list shortcuts (focus it with Tab): `/` focuses the toolbar's search, `j`/`k` move the focus from row to row,
 * Enter opens, `x` selects, Ctrl/Cmd+A selects the page (with bulk actions or `selectable`), Escape closes an open menu and then clears
 * the selection, `?` opens the shortcut list (a dialog; Escape or Close returns focus); never while typing in a field,
 * and none with `definition.shortcuts: false`. In a box narrower than 600 px (a phone, or a narrow pane on a wide
 * screen) the `table` layout shows as `rows`, or as cards when the app fills `card` and not `row`, unless `definition.phoneCards` is false. A column with `fromWidth` is in the
 * table only when the list's box is at least that wide.
 * The error state names `list.error` and its "Try again" runs `list.refresh` (when `useList` got `refresh`) and emits
 * `retry`; `emptyText` is the empty state's sentence, and with `addLabel` it offers that button, which emits `add`.
 * `row-click` (row) is emitted when the user clicks a row or card (not one of its buttons, links or fields, and not at
 * the end of a text selection) or presses Enter on the focused row: the event for a page that picks a row; both also
 * set `activeId` for a side pane. Cards are not virtual: they draw 200 rows and a "Show 200 more" button adds the next
 * 200 (it keeps focus; after the last batch the first new card takes it). With `definition.rowHref`,the primary cell renders as a real `<a>` so
 * Ctrl/Cmd+click, middle-click and the browser menu open the row in a new tab, while a plain click emits `row-click`
 * without reloading; Ctrl/Cmd+click elsewhere on the row opens the same address in a new tab.
 * Table features from `definition.table` (all opt-in): `sticky` (own scroll box, sticky header and first column, pinned
 * columns), `resize` (a drag handle per header that is also a focusable separator: arrow keys, Home, End, Delete),
 * `rowHeights` (`prefs.rowHeight`), `actionsMenu` (one "⋮" menu per row, destructive actions confirmed through
 * `useConfirm`, or the `confirm` prop's instance) and `virtualAbove` (only the rows in view are rendered). With the
 * `expand` slot each row gets a details button that opens the slot in a row under it. A column with `help` gets an info
 * button (`UiHelpHint`) after its header. Row controls inside table rows share one roving Tab stop so Tab leaves a
 * long table in one press; Left/Right move between row controls and Home/End jump to the first and last.
 * Groups: with `list.query.group` (a column offered by `definition.groupBy`) the table and the cards split the rows on
 * screen by that column; each group has a header (a `<tbody>` with a `rowgroup` header row, or an `<h3>` over the
 * cards) whose button folds it and shows the value, the row count and `definition.groupSummary`. Grouping turns
 * virtual rows off.
 * Inline edit: a column with `edit` gets an edit button per cell (or double-click the cell); Enter saves through the
 * column's `edit.save`, Escape cancels, focus returns to the button, a failed save shows its reason as an alert in the
 * cell. After a save or a bulk action (`list.runBulk`) a status line names the result (failed rows and why) with Undo.
 * Selection: the rows get checkboxes (and the toolbar a selection bar) with `definition.bulkActions` or with
 * `definition.selectable` alone; `selectedIds(list)` returns the picked ids. */
const props = defineProps<{ list: List<R>; label: string; addLabel?: string | undefined; emptyText?: string | undefined; confirm?: Confirm | undefined }>();
const emit = defineEmits<{ open: [row: R]; rowClick: [row: R]; retry: []; add: [] }>();
const slots = useSlots();
function retry(): void {
  if (props.list.refresh !== undefined) void props.list.refresh();
  emit("retry");
}
const text = useListText();
const uid = useId();

const id = (row: R): string => props.list.definition.rowId(row);
const columns = computed(() => props.list.visibleColumns.value);
/** The width of the box the rows are in (not the window's); `null` until it is measured. */
const rowsPane = useTemplateRef<HTMLElement>("rowsPane");
const room = useRoom(rowsPane);
/** The table's columns: all shown ones, less those that wait for a wider box (`fromWidth`). */
const tableColumns = computed(() => columns.value.filter((column) => column.fromWidth === undefined || room.value === null || room.value >= column.fromWidth));
const options = computed(() => props.list.definition.table ?? {});
const sticky = computed(() => options.value.sticky === true);
const resizable = computed(() => options.value.resize === true);
const rowHeight = computed(() => (options.value.rowHeights === true && props.list.prefs.rowHeight !== "normal" ? props.list.prefs.rowHeight : undefined));
const actionsMenu = computed(() => options.value.actionsMenu === true);
// Slots are not reactive: read them again before each update, as one may appear after the first render.
const expandable = ref(slots.expand !== undefined);
const actionsSlot = ref(slots.actions !== undefined);
/** The app drew its own cards and no rows: a narrow table keeps showing those cards. */
const ownCards = ref(slots.card !== undefined && slots.row === undefined);
onBeforeUpdate(() => {
  expandable.value = slots.expand !== undefined;
  actionsSlot.value = slots.actions !== undefined;
  ownCards.value = slots.card !== undefined && slots.row === undefined;
});
const hasActions = computed(() => (props.list.definition.rowActions ?? []).length > 0 || actionsSlot.value);

/** The width being dragged (not yet saved), else the width the user set; none keeps the content size. */
const dragging = ref<{ key: string; width: number } | null>(null);
const widthOf = (key: string): number | undefined => (dragging.value?.key === key ? dragging.value.width : props.list.prefs.widths[key]);
/** Header widths as laid out, for the resize separators' value. */
const measured = ref<Record<string, number>>({});

const bulk = computed(() => hasSelection(props.list.definition));
const pageIds = computed(() => props.list.rows.value.map(id));
const pageState = computed(() => props.list.selection.pageState(pageIds.value));
const showRows = computed(() => props.list.status.value === "ready");
const cell = (row: R, column: ListColumn<R>): string =>
  column.value ? column.value(row) : String((row as Record<string, unknown>)[column.key] ?? ""); // reason: default cell reads the key off a plain row
const parts = (row: R, column: ListColumn<R>): HighlightPart[] => highlightParts(cell(row, column), props.list.query.q);
const primaryColumn = computed(() => props.list.definition.columns.find((column) => column.pinned === true) ?? props.list.definition.columns[0]);
const name = (row: R): string => (primaryColumn.value ? cell(row, primaryColumn.value) : id(row));
const rowHref = (row: R): string | undefined => props.list.definition.rowHref?.(row);

// Sticky table: the edge each header sits at. The select and expand columns and the first column stick to the start,
// the actions to the end; the measured offsets land in `--ui-pin-s<n>` / `--ui-pin-e<n>` on the scroll box.
const SELECT = "\u0000select";
const EXPAND = "\u0000expand";
const ACTIONS = "\u0000actions";
const edges = computed<{ key: string; edge: "start" | "end" | null }[]>(() => {
  if (!sticky.value) return [];
  const lead = [...(bulk.value ? [SELECT] : []), ...(expandable.value ? [EXPAND] : [])].map((key) => ({ key, edge: "start" as const }));
  const data = tableColumns.value.map((column, at) => {
    const pin = props.list.pinOf(column.key);
    return { key: column.key, edge: pin === "none" ? (at === 0 ? ("start" as const) : null) : pin };
  });
  return [...lead, ...data, ...(hasActions.value ? [{ key: ACTIONS, edge: "end" as const }] : [])];
});
const stuck = computed(() => {
  const map = new Map<string, { edge: "start" | "end"; at: number }>();
  const starts = edges.value.filter((item) => item.edge === "start");
  const ends = edges.value.filter((item) => item.edge === "end").reverse();
  starts.forEach((item, at) => map.set(item.key, { edge: "start", at }));
  ends.forEach((item, at) => map.set(item.key, { edge: "end", at }));
  return map;
});
const stickOf = (key: string): "start" | "end" | undefined => stuck.value.get(key)?.edge;
function cellStyle(key: string, header: boolean): Record<string, string> | undefined {
  const width = header ? widthOf(key) : undefined;
  const style: Record<string, string> = width === undefined ? {} : { width: `${String(width)}px`, minWidth: `${String(width)}px` };
  const pin = stuck.value.get(key);
  if (pin !== undefined) style[pin.edge === "start" ? "insetInlineStart" : "insetInlineEnd"] = `var(--ui-pin-${pin.edge === "start" ? "s" : "e"}${String(pin.at)}, 0px)`;
  return Object.keys(style).length === 0 ? undefined : style;
}

const scrollBox = useTemplateRef<HTMLDivElement>("scroll");
const headRow = useTemplateRef<HTMLTableRowElement>("head");
/** Row heights measured, by row position; cleared when the rows change. */
const heights = new Map<string, number>();
watch(
  () => props.list.rows.value,
  () => heights.clear(),
);
function measure(): void {
  const head = headRow.value;
  if (head === null) return;
  const cells = [...head.children].filter((node): node is HTMLElement => node instanceof HTMLElement);
  const widths: Record<string, number> = {};
  for (const node of cells) if (node.dataset.key !== undefined) widths[node.dataset.key] = node.offsetWidth;
  if (JSON.stringify(widths) !== JSON.stringify(measured.value)) measured.value = widths;
  const box = scrollBox.value;
  if (box === null || !sticky.value) return;
  const offsets = (edge: "start" | "end", prefix: string): void => {
    let sum = 0;
    const list = cells.filter((node) => node.dataset.stick === edge);
    for (const [at, node] of (edge === "end" ? list.reverse() : list).entries()) {
      box.style.setProperty(`--ui-pin-${prefix}${String(at)}`, `${String(sum)}px`);
      sum += node.offsetWidth;
    }
  };
  offsets("start", "s");
  offsets("end", "e");
  // Rows that wrap differ in height: the window works from the average of every row measured so far. An average of the
  // rendered rows alone depends on the window it sets, and can flip between two windows forever.
  for (const [at, row] of [...box.querySelectorAll<HTMLElement>("tbody tr.ui-list__row")].entries()) {
    if (row.offsetHeight > 0) heights.set(row.getAttribute("aria-rowindex") ?? String(at), row.offsetHeight);
  }
  const average = heights.size > 0 ? Math.round([...heights.values()].reduce((sum, height) => sum + height, 0) / heights.size) : rowSize.value;
  // A small change is noise: ignoring it keeps measuring from re-rendering the window over and over.
  if (Math.abs(average - rowSize.value) > 2) rowSize.value = average;
  headSize.value = head.offsetHeight;
}

// Virtual rows: inside the sticky scroll box, above `virtualAbove` rows only the rows in view (plus a margin) render.
const OVERSCAN = 10;
const scrollTop = ref(0);
const viewSize = ref(0);
const rowSize = ref(40);
const headSize = ref(0);
const virtual = computed(() => {
  const above = options.value.virtualAbove ?? 500;
  return sticky.value && above > 0 && props.list.rows.value.length > above && props.list.query.group === undefined;
});
const windowStart = computed(() => (virtual.value ? Math.max(0, Math.floor(scrollTop.value / rowSize.value) - OVERSCAN) : 0));
const windowEnd = computed(() => {
  const count = props.list.rows.value.length;
  if (!virtual.value) return count;
  // Before the box is laid out (or without layout, as in tests) assume a screen of 600 px.
  const height = viewSize.value > 0 ? viewSize.value : 600;
  return Math.min(count, Math.ceil((scrollTop.value + height) / rowSize.value) + OVERSCAN);
});
const shownRows = computed(() => props.list.rows.value.slice(windowStart.value, windowEnd.value));
const padStart = computed(() => windowStart.value * rowSize.value);
const padEnd = computed(() => (props.list.rows.value.length - windowEnd.value) * rowSize.value);
function onScroll(): void {
  const box = scrollBox.value;
  if (box === null) return;
  scrollTop.value = box.scrollTop;
  viewSize.value = box.clientHeight;
}
// j/k in a scroll box: keep the focused row in view (under the sticky header).
function scrollToRow(index: number): void {
  const box = scrollBox.value;
  if (!sticky.value || box === null || index < 0) return;
  const top = index * rowSize.value;
  if (top < box.scrollTop) box.scrollTop = top;
  else if (headSize.value + top + rowSize.value > box.scrollTop + box.clientHeight) box.scrollTop = headSize.value + top + rowSize.value - box.clientHeight;
  onScroll();
}
// Roving focus: while focus is in the list, j/k move the real focus to the row (rows are tabindex -1, so Tab still
// goes through the controls), and a screen reader reads the row.
const root = useTemplateRef<HTMLDivElement>("root");
useRovingRowControls(root);
// In the `rows` layout a relative time in every row shares one Tab stop too; its actions keep their own stops.
useRovingRowControls(root, { rowSelector: ".ui-list__line", itemSelector: "time.ui-time" });
watch(
  () => props.list.focusIndex.value,
  async (index) => {
    scrollToRow(index);
    if (index < 0 || root.value === null || !root.value.contains(document.activeElement)) return;
    await nextTick();
    root.value.querySelector<HTMLElement>('.ui-list__row[data-focused="true"]')?.focus();
  },
);

// The shortcut list (`?`): a dialog in the list; Escape or Close returns focus to where it was.
const helpDialog = useTemplateRef<HTMLDivElement>("help");
const helpTitle = `${uid}-shortcuts`;
let helpReturn: HTMLElement | null = null;
watch(
  () => props.list.helpOpen.value,
  async (open) => {
    if (!open) return;
    helpReturn = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    await nextTick();
    helpDialog.value?.focus();
  },
);
function closeHelp(): void {
  props.list.helpOpen.value = false;
  (helpReturn ?? root.value)?.focus();
  helpReturn = null;
}
/** Keys inside the dialog stay there (no row shortcuts behind it); Tab keeps focus on its one control (modal);
 * Escape closes it. */
function helpKey(event: KeyboardEvent): void {
  event.stopPropagation();
  if (event.key === "Tab") {
    event.preventDefault();
    helpDialog.value?.querySelector<HTMLElement>("[data-list-shortcuts-close]")?.focus();
    return;
  }
  if (event.key !== "Escape") return;
  event.preventDefault();
  closeHelp();
}
/** The list's keys, each entry one binding: for the `?` dialog here and for the page's shortcut help. */
const shortcutRows = computed(() => [
  { keys: ["/"], label: text.keySearch },
  { keys: ["j", "k"], label: text.keyRows },
  { keys: ["Enter"], label: text.keyOpen },
  ...(bulk.value
    ? [
        { keys: ["x"], label: text.keySelect },
        { keys: ["shift+click"], label: text.keyRange },
        { keys: ["mod+a"], label: text.keySelectPage },
      ]
    : []),
  { keys: ["Esc"], label: text.keyEscape },
  { keys: ["?"], label: text.keyHelp },
]);
useKeyHints(() =>
  props.list.definition.shortcuts === false
    ? []
    : shortcutRows.value.map((row) => ({ id: `list:${props.label}:${row.keys.join(" ")}`, group: props.label, label: row.label, keys: row.keys })),
);
let observer: ResizeObserver | undefined;
onMounted(() => {
  measure();
  onScroll();
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => {
      measure();
      onScroll();
    });
    if (scrollBox.value !== null) observer.observe(scrollBox.value);
  }
});
onUpdated(measure);
onBeforeUnmount(() => observer?.disconnect());

// Column resize: drag the handle, tap it for narrow/auto/widen buttons, or arrow keys on it (Shift: bigger steps), Home / End: the limits, Delete: automatic.
const clamp = (width: number): number => Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, Math.round(width)));
const activeResize = ref<string | null>(null);
let resizeMoved = false;
function saveWidth(key: string, width: number | null): void {
  const { [key]: _old, ...rest } = props.list.prefs.widths;
  props.list.prefs.widths = width === null ? rest : { ...rest, [key]: clamp(width) };
}
const widthNow = (key: string): number => clamp(widthOf(key) ?? measured.value[key] ?? MIN_COLUMN_WIDTH);
function closeResize(restoreFocus = false): void {
  const key = activeResize.value;
  if (key === null) return;
  activeResize.value = null;
  if (restoreFocus) headRow.value?.querySelector<HTMLElement>(`th[data-key="${CSS.escape(key)}"] [data-resize]`)?.focus();
}
function onResizeOutside(event: Event): void {
  const target = event.target;
  if (target instanceof Element && target.closest(".ui-list__resize, .ui-list__resize-actions") !== null) return;
  closeResize();
}
watch(activeResize, (key) => {
  if (key !== null) document.addEventListener("pointerdown", onResizeOutside, true);
  else document.removeEventListener("pointerdown", onResizeOutside, true);
});
onBeforeUnmount(() => document.removeEventListener("pointerdown", onResizeOutside, true));
function startResize(key: string, event: PointerEvent): void {
  const handle = event.currentTarget as HTMLElement; // reason: the listener is bound to the handle
  const header = handle.closest("th");
  const from = clamp(widthOf(key) ?? header?.offsetWidth ?? MIN_COLUMN_WIDTH);
  const sign = header !== null && getComputedStyle(header).direction === "rtl" ? -1 : 1;
  const x = event.clientX;
  resizeMoved = false;
  event.preventDefault();
  handle.setPointerCapture(event.pointerId);
  dragging.value = { key, width: from };
  const move = (next: PointerEvent): void => {
    if (Math.abs(next.clientX - x) > 4) resizeMoved = true;
    dragging.value = { key, width: clamp(from + (next.clientX - x) * sign) };
  };
  const stop = (): void => {
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", stop);
    handle.removeEventListener("pointercancel", stop);
    if (dragging.value !== null && resizeMoved) saveWidth(key, dragging.value.width);
    dragging.value = null;
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", stop);
  handle.addEventListener("pointercancel", stop);
}
function tapResize(key: string): void {
  if (resizeMoved) {
    resizeMoved = false;
    return;
  }
  activeResize.value = activeResize.value === key ? null : key;
}
function resizeEscape(event: KeyboardEvent): void {
  if (activeResize.value === null) return;
  event.preventDefault();
  event.stopPropagation();
  closeResize(true);
}
function resizeKey(key: string, event: KeyboardEvent): void {
  const step = event.shiftKey ? 50 : 10;
  const rtl = getComputedStyle(event.currentTarget as HTMLElement).direction === "rtl"; // reason: the listener is bound to the handle
  const grow = { ArrowRight: rtl ? -step : step, ArrowLeft: rtl ? step : -step, ArrowUp: step, ArrowDown: -step }[event.key];
  if (grow !== undefined) saveWidth(key, widthNow(key) + grow);
  else if (event.key === "Home") saveWidth(key, MIN_COLUMN_WIDTH);
  else if (event.key === "End") saveWidth(key, MAX_COLUMN_WIDTH);
  else if (event.key === "Delete" || event.key === "Backspace") saveWidth(key, null);
  else return;
  event.preventDefault();
  event.stopPropagation();
}

// Row expand: a button per row opens the `expand` slot in a row under it.
const expanded = ref<ReadonlySet<string>>(new Set());
const isExpanded = (rowId: string): boolean => expanded.value.has(rowId);
function toggleExpand(rowId: string): void {
  const next = new Set(expanded.value);
  if (next.has(rowId)) next.delete(rowId);
  else next.add(rowId);
  expanded.value = next;
}
const detailId = (rowId: string): string => `${uid}-details-${rowId.replace(/\s+/g, "_")}`;
const columnCount = computed(() => tableColumns.value.length + (bulk.value ? 1 : 0) + (expandable.value ? 1 : 0) + (hasActions.value ? 1 : 0));

// Row actions: a confirmed action asks first; in the menu every destructive one does.
const ask = props.confirm?.confirm ?? useConfirm().confirm;
async function runAction(action: RowAction<R>, row: R, menu: boolean): Promise<void> {
  const asks = (action.confirm !== undefined && action.confirm !== false) || (menu && action.destructive === true);
  if (asks) {
    const title = typeof action.confirm === "string" ? action.confirm : fmt(text.confirmRowAction, { action: action.label, n: name(row) });
    if (!(await ask({ title, target: name(row), confirmLabel: action.label, destructive: action.destructive === true }))) return;
  }
  action.run(row);
}
const menuItems = (row: R): RowActionItem[] =>
  props.list.actionsFor(row).map((action) => ({
    key: action.key,
    label: action.label,
    tooltip: `${action.label}: ${name(row)}`,
    destructive: action.destructive === true,
    run: () => void runAction(action, row, true),
  }));

const lanes = computed(() => {
  const key = props.list.definition.boardBy;
  const column = props.list.definition.columns.find((candidate) => candidate.key === key);
  const groups = new Map<string, R[]>();
  for (const row of props.list.rows.value) {
    const lane = column ? cell(row, column) : "";
    groups.set(lane, [...(groups.get(lane) ?? []), row]);
  }
  return [...groups.entries()];
});
const sortState = (key: string): "ascending" | "descending" | "none" => {
  const sort = props.list.query.sort;
  return sort?.key !== key ? "none" : sort.direction === "asc" ? "ascending" : "descending";
};
const levelOf = (key: string): number | null => {
  const at = (props.list.query.then ?? []).findIndex((level) => level.key === key);
  return at < 0 ? null : at + 2;
};
const thenState = (key: string): "ascending" | "descending" | null => {
  const level = (props.list.query.then ?? []).find((candidate) => candidate.key === key);
  return level === undefined ? null : level.direction === "asc" ? "ascending" : "descending";
};
function onSortClick(key: string, event: MouseEvent): void {
  if (event.shiftKey) props.list.addSort(key);
  else props.list.toggleSort(key);
}
// A narrow box (under 600 px) shows the `table` layout as rows (as cards when the app fills only `card`), unless `phoneCards: false`. Until the box is measured
// the window's width stands in for it, so a phone does not draw a table first.
const NARROW = 600;
const PHONE = "(max-width: 599.98px)";
const phoneMedia = typeof globalThis.matchMedia === "function" ? globalThis.matchMedia(PHONE) : undefined;
const phone = ref(phoneMedia?.matches ?? false);
const onPhoneMedia = (): void => {
  phone.value = phoneMedia?.matches ?? false;
};
onMounted(() => phoneMedia?.addEventListener("change", onPhoneMedia));
onBeforeUnmount(() => phoneMedia?.removeEventListener("change", onPhoneMedia));
const narrow = computed(() => (room.value === null ? phone.value : room.value < NARROW));
watch(
  narrow,
  (value) => {
    props.list.narrow.value = value;
  },
  { immediate: true },
);
const view = computed(() => (props.list.view.value === "table" && narrow.value && props.list.definition.phoneCards !== false ? (ownCards.value ? "cards" : "rows") : props.list.view.value));
/** An app view marked `pane`: the table, with its `view-<id>` slot as the side pane. */
const paneView = computed(() => (isPaneView(props.list.definition, view.value) ? appViews(props.list.definition).find((option) => option.id === view.value) : undefined));
/** An app view from `definition.views`: its `view-<id>` slot gets the rows instead of a built-in layout. */
const custom = computed(() => paneView.value === undefined && !isBuiltinView(view.value) && appViews(props.list.definition).some((option) => option.id === view.value));
const isMap = computed(() => view.value === "map" || view.value === "table+map");
/** The consumer's pane beside (or instead of) the rows: the map, the calendar or a pane view's slot. */
const side = computed<"map" | "calendar" | "pane" | null>(() => {
  if (isMap.value) return "map";
  if (view.value === "calendar" || view.value === "list+calendar") return "calendar";
  return paneView.value === undefined ? null : "pane";
});
/** Rows and the side pane next to each other (two tabs in a narrow box); `calendar` alone shows no rows. */
const split = computed(() => side.value !== null && view.value !== "calendar");
/** Whether the two fit side by side (`UiSplit` measures). */
const sideBySide = ref(false);
const sideLabel = computed(() => paneView.value?.label ?? (isMap.value ? text.paneMap : text.paneCalendar));
const asTable = computed(() => view.value === "table" || view.value === "table+map" || paneView.value !== undefined);
const asRows = computed(() => view.value === "rows");
const asCards = computed(() => view.value === "cards" || view.value === "map" || view.value === "list+calendar");
const rowSecondaryColumns = computed(() => columns.value.filter((column) => column.pinned !== true && column.key !== primaryColumn.value?.key));
/** The second line of a row: an empty value is left out with its separator; a slot may draw something for it, so it stays. */
const lineColumns = (row: R): ListColumn<R>[] =>
  rowSecondaryColumns.value.filter((column) => slots.cell !== undefined || slots[`cell-${column.key}`] !== undefined || cell(row, column).trim() !== "");
/** Several actions beside a title do not fit a narrow box: they move into the row's menu. */
const lineMenu = (row: R): boolean => actionsMenu.value || (narrow.value && props.list.actionsFor(row).length > 1);
const activeId = ref<string | null>(null);
const hoveredId = ref<string | null>(null);
const pane = ref<"list" | "side">("list");
// Without rows the side is not drawn, so the list pane (with the state and its message) is the one shown.
const shownPane = computed(() => (showRows.value ? pane.value : "list"));
const select = (rowId: string | null): void => {
  activeId.value = rowId;
};
const hover = (rowId: string | null): void => {
  hoveredId.value = rowId;
};
// Groups (`query.group`, offered by `definition.groupBy`): the rows on screen split by one column, each group a
// `<tbody>` with a header row (table) or a heading (cards); a header's button folds the group. Without a group the
// rows render as before, one group of every shown row.
const grouped = computed(() => props.list.query.group !== undefined && (asTable.value || asRows.value || asCards.value));
const groups = computed<RowGroup<R>[]>(() => {
  const key = props.list.query.group;
  if (key === undefined || !grouped.value) return [{ value: "", rows: asTable.value ? shownRows.value : [...props.list.rows.value], summary: "" }];
  return groupRows(props.list.definition, props.list.rows.value, key);
});
const collapsed = ref<ReadonlySet<string>>(new Set());
watch(
  () => props.list.query.group,
  () => {
    collapsed.value = new Set();
  },
);
const isCollapsed = (value: string): boolean => grouped.value && collapsed.value.has(value);
function toggleGroup(value: string): void {
  const next = new Set(collapsed.value);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  collapsed.value = next;
}
const groupId = (at: number): string => `${uid}-group-${String(at)}`;
const groupTitle = (group: RowGroup<R>): string => `${group.value === "" ? text.noLane : group.value} (${String(group.rows.length)})`;

// Cards are not virtual, so a long list draws one batch and a button adds the next.
const CARD_BATCH = 200;
const cardLimit = ref(CARD_BATCH);
// `page` is left out: with "Load more" it grows the rows, and the cards already drawn must stay.
watch(
  () => JSON.stringify({ ...props.list.query, page: 0 }),
  () => {
    cardLimit.value = CARD_BATCH;
  },
);
/** The rows of the unfolded groups, in the order the cards show them. */
const openRows = computed(() => groups.value.filter((group) => !isCollapsed(group.value)).flatMap((group) => group.rows));
const cardsLeft = computed(() => Math.max(0, openRows.value.length - cardLimit.value));
/** Each group with the cards it draws; a group wholly past the limit waits, its heading too. */
const cardGroups = computed(() => {
  let left = cardLimit.value;
  return groups.value
    .map((group) => {
      const shown = isCollapsed(group.value) ? [] : group.rows.slice(0, left);
      left -= shown.length;
      return { ...group, shown };
    })
    .filter((group) => !grouped.value || group.shown.length > 0 || isCollapsed(group.value));
});
// A row reached by j/k or picked on the map gets its card or hairline row drawn.
watch([() => props.list.focusedId.value, activeId, () => asCards.value || asRows.value], ([focused, active, listShown]) => {
  if (!listShown) return;
  for (const rowId of [focused, active]) {
    const at = openRows.value.findIndex((row) => id(row) === rowId);
    if (at >= cardLimit.value) cardLimit.value = Math.ceil((at + 1) / CARD_BATCH) * CARD_BATCH;
  }
});
/** The button keeps focus while it stays; after the last batch the first new card or row takes it. */
async function showMore(): Promise<void> {
  const first = cardLimit.value;
  cardLimit.value += CARD_BATCH;
  if (cardsLeft.value > 0) return;
  const next = openRows.value[first];
  await nextTick();
  rowsPane.value?.querySelectorAll<HTMLElement>(".ui-list__card, .ui-list__line")[first]?.focus();
  // The list's own cursor follows, so Enter, `x` and `j` act on this card.
  props.list.focusIndex.value = props.list.rows.value.findIndex((row) => row === next);
}

// The notice after a change (inline edit, bulk action): Undo, then focus stays in the notice (its Dismiss button).
const noticeBox = useTemplateRef<HTMLDivElement>("notice");
async function undoChange(): Promise<void> {
  const undo = props.list.notice.value?.undo;
  if (undo === undefined) return;
  await undo();
  await nextTick();
  noticeBox.value?.querySelector<HTMLElement>("[data-list-notice-dismiss]")?.focus();
}

function isPlainClick(event: MouseEvent): boolean {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

/** A click on the row's own link: plain click opens in place; modified click lets the browser open a new tab. */
function onRowLinkClick(row: R, event: MouseEvent): void {
  if (!isPlainClick(event)) return;
  event.preventDefault();
  select(id(row));
  emit("rowClick", row);
}

/** A click that is the row's own: not on a control inside it, and not the end of selecting its text. */
function onRowClick(row: R, event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target : null;
  const control = target?.closest("a, button, input, select, textarea, label, summary, [role=button], [role=menuitem]");
  if (control !== null && control !== undefined) return;
  if ((window.getSelection()?.toString() ?? "") !== "") return;
  const href = rowHref(row);
  if (href !== undefined && !isPlainClick(event)) {
    if (event.ctrlKey || event.metaKey || event.button === 1) {
      window.open(href, "_blank", "noopener,noreferrer");
    }
    return;
  }
  select(id(row));
  emit("rowClick", row);
}

function onKeydown(event: KeyboardEvent): void {
  const opens = props.list.definition.shortcuts !== false && listKeyAction(event) === "open";
  props.list.onKeydown(event);
  if (!opens) return;
  const row = props.list.rows.value.find((candidate) => id(candidate) === props.list.focusedId.value);
  if (row !== undefined) {
    select(id(row));
    emit("rowClick", row);
    emit("open", row);
  }
}

function onSelect(row: R, event: MouseEvent): void {
  if (event.shiftKey) props.list.selection.toggleRange(pageIds.value, id(row));
  else props.list.selection.toggle(id(row));
}
</script>

<template>
  <div
    ref="root"
    :class="['ui-list', { 'ui-list--split': split, 'ui-list--map': isMap }]"
    :data-layout="view"
    :data-pane="shownPane === 'side' ? side : 'list'"
    :data-density="list.prefs.density"
    :data-card-size="list.prefs.cardSize"
    :data-row-height="rowHeight"
    tabindex="0"
    role="group"
    :aria-label="label"
    @keydown="onKeydown"
  >
    <div v-if="split" v-show="!sideBySide" class="ui-list__panetabs" role="group" :aria-label="text.layout">
      <button type="button" class="ui-list__btn" :aria-pressed="shownPane === 'list'" @click="pane = 'list'">{{ text.paneList }}</button>
      <button type="button" class="ui-list__btn" :aria-pressed="shownPane === 'side'" @click="pane = 'side'">{{ sideLabel }}</button>
    </div>
    <!-- The split's slots are drawn by UiSplit, so its updates (not only this component's) re-measure the table. -->
    <UiSplit
      :single="!split || !showRows"
      :show="shownPane === 'side' ? 'side' : 'main'"
      :persist-key="`list.${list.definition.id}`"
      @split="sideBySide = $event"
      @vue:updated="measure"
    >
    <template #main>
    <div ref="rowsPane" class="ui-list__pane">
    <UiListState
      :status="list.status.value"
      :active="list.active.value"
      :view="view"
      :error="list.error.value"
      :add-label="addLabel"
      :empty-text="emptyText"
      :columns="columns.length + (bulk ? 1 : 0)"
      @clear="list.clearFilters()"
      @retry="retry"
      @add="emit('add')"
    >
      <template v-for="slotName in ['loading', 'error', 'no-results', 'empty'] as const" #[slotName]>
        <slot :name="slotName" />
      </template>
    </UiListState>

    <div v-if="showRows && custom" class="ui-list__custom" :data-view="view">
      <slot :name="`view-${view}`" :rows="list.rows.value" :list="list" />
    </div>
    <template v-else-if="showRows && view !== 'calendar'">
      <div
        v-if="asTable"
        ref="scroll"
        :class="sticky ? 'ui-list__scroll' : 'ui-list__hscroll'"
        :role="sticky ? 'region' : undefined"
        :aria-label="sticky ? label : undefined"
        :tabindex="sticky ? 0 : undefined"
        @scroll="onScroll"
      >
      <table :aria-rowcount="virtual ? list.rows.value.length + 1 : undefined" :data-sticky="sticky || undefined">
        <caption class="ui-list__sr">{{ label }}</caption>
        <thead>
          <tr ref="head" :aria-rowindex="virtual ? 1 : undefined">
            <th v-if="bulk" scope="col" :data-stick="stickOf(SELECT)" :style="cellStyle(SELECT, false)">
              <input
                type="checkbox"
                :aria-label="text.selectPage"
                :checked="pageState === 'all'"
                :indeterminate="pageState === 'some'"
                @change="list.selection.togglePage(pageIds)"
              />
            </th>
            <th v-if="expandable" scope="col" :data-stick="stickOf(EXPAND)" :style="cellStyle(EXPAND, false)"><span class="ui-list__sr">{{ text.details }}</span></th>
            <th
              v-for="column in tableColumns"
              :key="column.key"
              scope="col"
              :data-key="column.key"
              :data-stick="stickOf(column.key)"
              :class="{ 'ui-list__th--resize': resizable, 'ui-list__end': column.align === 'end' }"
              :aria-sort="column.sortable ? sortState(column.key) : undefined"
              :style="cellStyle(column.key, true)"
            >
              <button v-if="column.sortable" type="button" @click="onSortClick(column.key, $event)">
                {{ columnLabel(column) }}
                <span aria-hidden="true">{{ thenState(column.key) !== null ? (thenState(column.key) === "ascending" ? "▲" : "▼") + String(levelOf(column.key)) : sortState(column.key) === "ascending" ? "▲" : sortState(column.key) === "descending" ? "▼" : "↕" }}</span>
              </button>
              <template v-else>{{ columnLabel(column) }}</template>
              <UiHelpHint v-if="column.help" :text="column.help" :about="columnLabel(column)" class="ui-list__th-help" />
              <!-- A focusable separator is the ARIA pattern for a resize handle (a widget with a value); tap opens sibling buttons. -->
              <span
                v-if="resizable"
                class="ui-list__resize"
                role="separator"
                aria-orientation="vertical"
                tabindex="0"
                data-resize
                :aria-label="fmt(text.resizeColumn, { n: columnLabel(column) })"
                :title="text.resizeHint"
                :aria-valuenow="widthNow(column.key)"
                :aria-valuemin="MIN_COLUMN_WIDTH"
                :aria-valuemax="MAX_COLUMN_WIDTH"
                @pointerdown="startResize(column.key, $event)"
                @click="tapResize(column.key)"
                @keydown="resizeKey(column.key, $event)"
                @keydown.esc="resizeEscape"
              />
              <div
                v-if="resizable && activeResize === column.key"
                class="ui-list__resize-actions"
                role="group"
                :aria-label="fmt(text.resizeColumn, { n: columnLabel(column) })"
                data-resize-controls
                @keydown.esc="resizeEscape"
              >
                <button type="button" class="ui-list__btn ui-list__resize-action" data-resize-narrow :aria-label="`${fmt(text.resizeColumn, { n: columnLabel(column) })}: -`" @click="saveWidth(column.key, widthNow(column.key) - 40)">−</button>
                <button type="button" class="ui-list__btn ui-list__resize-action" data-resize-reset :aria-label="`${fmt(text.resizeColumn, { n: columnLabel(column) })}: auto`" @click="saveWidth(column.key, null)">↺</button>
                <button type="button" class="ui-list__btn ui-list__resize-action" data-resize-widen :aria-label="`${fmt(text.resizeColumn, { n: columnLabel(column) })}: +`" @click="saveWidth(column.key, widthNow(column.key) + 40)">+</button>
              </div>
            </th>
            <th v-if="hasActions" scope="col" :data-stick="stickOf(ACTIONS)" :style="cellStyle(ACTIONS, false)"><span class="ui-list__sr">{{ text.actions }}</span></th>
          </tr>
        </thead>
        <tbody v-for="(group, groupAt) in groups" :id="grouped ? groupId(groupAt) : undefined" :key="group.value" :data-group="grouped ? group.value : undefined">
          <tr v-if="grouped" class="ui-list__grouphead">
            <th :colspan="columnCount" scope="rowgroup">
              <button type="button" class="ui-list__grouptoggle" data-group-toggle :aria-expanded="!isCollapsed(group.value)" :aria-controls="groupId(groupAt)" @click="toggleGroup(group.value)">
                <span aria-hidden="true">{{ isCollapsed(group.value) ? "▸" : "▾" }}</span> {{ groupTitle(group) }}
              </button>
              <span v-if="group.summary !== ''" class="ui-list__groupsum" data-group-summary>{{ group.summary }}</span>
            </th>
          </tr>
          <tr v-if="virtual && padStart > 0" class="ui-list__spacer" aria-hidden="true"><td :colspan="columnCount" :style="{ height: `${padStart}px` }" /></tr>
          <template v-for="(row, at) in isCollapsed(group.value) ? [] : group.rows" :key="id(row)">
          <tr
            class="ui-list__row"
            tabindex="-1"
            :aria-rowindex="virtual ? windowStart + at + 2 : undefined"
            :data-focused="list.focusedId.value === id(row)"
            :data-selected="list.selection.isSelected(id(row))"
            :data-active="activeId === id(row)"
            :data-hovered="hoveredId === id(row)"
            @dblclick="emit('open', row)"
            @click="onRowClick(row, $event)"
            @mouseenter="hover(id(row))"
            @mouseleave="hover(null)"
            @focusin="hover(id(row))"
            @focusout="hover(null)"
          >
            <td v-if="bulk" :data-stick="stickOf(SELECT)" :style="cellStyle(SELECT, false)">
              <input type="checkbox" :aria-label="fmt(text.selectRow, { n: name(row) })" :checked="list.selection.isSelected(id(row))" @click="onSelect(row, $event)" />
            </td>
            <td v-if="expandable" :data-stick="stickOf(EXPAND)" :style="cellStyle(EXPAND, false)">
              <button
                type="button"
                class="ui-list__btn ui-list__expand"
                data-expand
                :aria-expanded="isExpanded(id(row))"
                :aria-controls="isExpanded(id(row)) ? detailId(id(row)) : undefined"
                :aria-label="fmt(isExpanded(id(row)) ? text.hideDetails : text.showDetails, { n: name(row) })"
                :title="fmt(isExpanded(id(row)) ? text.hideDetails : text.showDetails, { n: name(row) })"
                @click="toggleExpand(id(row))"
              >
                <span aria-hidden="true">{{ isExpanded(id(row)) ? "▾" : "▸" }}</span>
              </button>
            </td>
            <td v-for="column in tableColumns" :key="column.key" :class="{ 'ui-list__end': column.align === 'end' }" :data-stick="stickOf(column.key)" :style="cellStyle(column.key, false)" :title="rowHeight === 'compact' ? cell(row, column) : undefined">
              <ListCellEdit v-if="column.edit" :list="list" :row="row" :column="column" :name="name(row)">
                <a v-if="rowHref(row) !== undefined && column.key === primaryColumn?.key" class="ui-list__rowlink" :href="rowHref(row)" @click="onRowLinkClick(row, $event)">
                  <slot v-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
                  <slot v-else name="cell" :row="row" :column="column"><template v-for="(part, n) in parts(row, column)" :key="n"><mark v-if="part.match" class="ui-list__mark">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></slot>
                </a>
                <slot v-else-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
                <slot v-else name="cell" :row="row" :column="column"><template v-for="(part, n) in parts(row, column)" :key="n"><mark v-if="part.match" class="ui-list__mark">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></slot>
              </ListCellEdit>
              <a v-else-if="rowHref(row) !== undefined && column.key === primaryColumn?.key" class="ui-list__rowlink" :href="rowHref(row)" @click="onRowLinkClick(row, $event)">
                <slot v-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
                <slot v-else name="cell" :row="row" :column="column"><template v-for="(part, n) in parts(row, column)" :key="n"><mark v-if="part.match" class="ui-list__mark">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></slot>
              </a>
              <slot v-else-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
              <slot v-else name="cell" :row="row" :column="column"><template v-for="(part, n) in parts(row, column)" :key="n"><mark v-if="part.match" class="ui-list__mark">{{ part.text }}</mark><template v-else>{{ part.text }}</template></template></slot>
            </td>
            <td v-if="hasActions" :data-stick="stickOf(ACTIONS)" :style="cellStyle(ACTIONS, false)">
              <slot name="actions" :row="row">
                <UiRowActions v-if="actionsMenu" menu :actions="menuItems(row)" :menu-label="fmt(text.rowActionsFor, { n: name(row) })" />
                <template v-else>
                  <button v-for="action in list.actionsFor(row)" :key="action.key" type="button" class="ui-list__btn" :class="{ 'ui-list__btn--danger': action.destructive }" :aria-label="`${action.label}: ${name(row)}`" :title="`${action.label}: ${name(row)}`" @click="runAction(action, row, false)">{{ action.label }}</button>
                </template>
              </slot>
            </td>
          </tr>
          <tr v-if="expandable && isExpanded(id(row))" :id="detailId(id(row))" class="ui-list__detail">
            <td :colspan="columnCount"><slot name="expand" :row="row" /></td>
          </tr>
          </template>
          <tr v-if="virtual && padEnd > 0" class="ui-list__spacer" aria-hidden="true"><td :colspan="columnCount" :style="{ height: `${padEnd}px` }" /></tr>
        </tbody>
      </table>
      </div>

      <template v-else-if="asRows">
      <template v-for="(group, groupAt) in cardGroups" :key="group.value">
      <h3 v-if="grouped" class="ui-list__grouphead" :data-group="group.value">
        <button type="button" class="ui-list__grouptoggle" data-group-toggle :aria-expanded="!isCollapsed(group.value)" :aria-controls="groupId(groupAt)" @click="toggleGroup(group.value)">
          <span aria-hidden="true">{{ isCollapsed(group.value) ? "▸" : "▾" }}</span> {{ groupTitle(group) }}
        </button>
        <span v-if="group.summary !== ''" class="ui-list__groupsum" data-group-summary>{{ group.summary }}</span>
      </h3>
      <ul v-show="!isCollapsed(group.value)" :id="grouped ? groupId(groupAt) : undefined" class="ui-list__rows">
        <li
          v-for="row in group.shown"
          :key="id(row)"
          class="ui-list__line ui-list__row"
          :data-lines="$slots.row || lineColumns(row).length > 0 ? '2' : '1'"
          tabindex="-1"
          :data-focused="list.focusedId.value === id(row)"
          :data-selected="list.selection.isSelected(id(row))"
          :data-active="activeId === id(row)"
          :data-hovered="hoveredId === id(row)"
          @click="onRowClick(row, $event)"
          @keyup.enter="select(id(row))"
          @mouseenter="hover(id(row))"
          @mouseleave="hover(null)"
          @focusin="hover(id(row))"
          @focusout="hover(null)"
        >
          <label v-if="bulk" class="ui-list__line-check">
            <input type="checkbox" :aria-label="fmt(text.selectRow, { n: name(row) })" :checked="list.selection.isSelected(id(row))" @click="onSelect(row, $event)" />
          </label>
          <div class="ui-list__line-main">
            <slot name="row" :row="row">
              <span class="ui-list__line-title">
                <a v-if="rowHref(row) !== undefined" class="ui-list__rowlink" :href="rowHref(row)" @click="onRowLinkClick(row, $event)">
                  <template v-if="primaryColumn">
                    <slot v-if="$slots[`cell-${primaryColumn.key}`]" :name="`cell-${primaryColumn.key}`" :row="row" :column="primaryColumn" />
                    <slot v-else name="cell" :row="row" :column="primaryColumn">{{ cell(row, primaryColumn) }}</slot>
                  </template>
                  <template v-else>{{ name(row) }}</template>
                </a>
                <template v-else-if="primaryColumn">
                  <slot v-if="$slots[`cell-${primaryColumn.key}`]" :name="`cell-${primaryColumn.key}`" :row="row" :column="primaryColumn" />
                  <slot v-else name="cell" :row="row" :column="primaryColumn">{{ cell(row, primaryColumn) }}</slot>
                </template>
                <template v-else>{{ name(row) }}</template>
              </span>
              <span v-if="lineColumns(row).length > 0" class="ui-list__line-sub">
                <template v-for="(column, colAt) in lineColumns(row)" :key="column.key">
                  <span v-if="colAt > 0" class="ui-list__line-sep" aria-hidden="true">·</span>
                  <span class="ui-list__line-meta">
                    <span class="ui-list__sr">{{ columnLabel(column) }}: </span>
                    <slot v-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
                    <slot v-else name="cell" :row="row" :column="column">{{ cell(row, column) }}</slot>
                  </span>
                </template>
              </span>
            </slot>
          </div>
          <div v-if="hasActions" class="ui-list__line-actions">
            <slot name="actions" :row="row">
              <UiRowActions v-if="lineMenu(row)" menu :actions="menuItems(row)" :menu-label="fmt(text.rowActionsFor, { n: name(row) })" />
              <template v-else>
                <button v-for="action in list.actionsFor(row)" :key="action.key" type="button" class="ui-list__btn ui-list__btn--quiet" :class="{ 'ui-list__btn--danger': action.destructive }" :aria-label="`${action.label}: ${name(row)}`" :title="`${action.label}: ${name(row)}`" @click="runAction(action, row, false)">{{ action.label }}</button>
              </template>
            </slot>
          </div>
        </li>
      </ul>
      </template>
      <button v-if="cardsLeft > 0" type="button" class="ui-list__btn" data-show-more @click="showMore">{{ fmt(text.showMore, { n: Math.min(CARD_BATCH, cardsLeft) }) }}</button>
      </template>

      <template v-else-if="asCards">
      <template v-for="(group, groupAt) in cardGroups" :key="group.value">
      <h3 v-if="grouped" class="ui-list__grouphead" :data-group="group.value">
        <button type="button" class="ui-list__grouptoggle" data-group-toggle :aria-expanded="!isCollapsed(group.value)" :aria-controls="groupId(groupAt)" @click="toggleGroup(group.value)">
          <span aria-hidden="true">{{ isCollapsed(group.value) ? "▸" : "▾" }}</span> {{ groupTitle(group) }}
        </button>
        <span v-if="group.summary !== ''" class="ui-list__groupsum" data-group-summary>{{ group.summary }}</span>
      </h3>
      <ul v-show="!isCollapsed(group.value)" :id="grouped ? groupId(groupAt) : undefined" class="ui-list__cards">
        <li
          v-for="row in group.shown"
          :key="id(row)"
          class="ui-list__card ui-list__row"
          tabindex="-1"
          :data-focused="list.focusedId.value === id(row)"
          :data-selected="list.selection.isSelected(id(row))"
          :data-active="activeId === id(row)"
          :data-hovered="hoveredId === id(row)"
          @click="onRowClick(row, $event)"
          @keyup.enter="select(id(row))"
          @mouseenter="hover(id(row))"
          @mouseleave="hover(null)"
          @focusin="hover(id(row))"
          @focusout="hover(null)"
        >
          <slot name="card" :row="row">
            <strong>
              <a v-if="rowHref(row) !== undefined" class="ui-list__rowlink" :href="rowHref(row)" @click="onRowLinkClick(row, $event)">
                <template v-if="primaryColumn">
                  <slot v-if="$slots[`cell-${primaryColumn.key}`]" :name="`cell-${primaryColumn.key}`" :row="row" :column="primaryColumn" />
                  <slot v-else name="cell" :row="row" :column="primaryColumn">{{ cell(row, primaryColumn) }}</slot>
                </template>
                <template v-else>{{ name(row) }}</template>
              </a>
              <template v-else-if="primaryColumn">
                <slot v-if="$slots[`cell-${primaryColumn.key}`]" :name="`cell-${primaryColumn.key}`" :row="row" :column="primaryColumn" />
                <slot v-else name="cell" :row="row" :column="primaryColumn">{{ cell(row, primaryColumn) }}</slot>
              </template>
              <template v-else>{{ name(row) }}</template>
            </strong>
            <div v-for="column in columns.filter((c) => c.pinned !== true && c.key !== primaryColumn?.key)" :key="column.key">
              {{ columnLabel(column) }}:
              <slot v-if="$slots[`cell-${column.key}`]" :name="`cell-${column.key}`" :row="row" :column="column" />
              <slot v-else name="cell" :row="row" :column="column">{{ cell(row, column) }}</slot>
            </div>
          </slot>
          <label v-if="bulk"><input type="checkbox" :aria-label="fmt(text.selectRow, { n: name(row) })" :checked="list.selection.isSelected(id(row))" @click="onSelect(row, $event)" /></label>
          <button v-for="action in list.actionsFor(row)" :key="action.key" type="button" class="ui-list__btn" :class="{ 'ui-list__btn--danger': action.destructive }" :aria-label="`${action.label}: ${name(row)}`" @click="runAction(action, row, false)">{{ action.label }}</button>
        </li>
      </ul>
      </template>
      <button v-if="cardsLeft > 0" type="button" class="ui-list__btn" data-show-more @click="showMore">{{ fmt(text.showMore, { n: Math.min(CARD_BATCH, cardsLeft) }) }}</button>
      </template>

      <div v-else class="ui-list__board">
        <section v-for="[lane, laneRows] in lanes" :key="lane" class="ui-list__lane" :aria-label="lane === '' ? text.noLane : lane">
          <h3>{{ lane === "" ? text.noLane : lane }} ({{ laneRows.length }})</h3>
          <ul class="ui-list__lane-rows">
            <li
              v-for="row in laneRows"
              :key="id(row)"
              class="ui-list__card ui-list__row"
              tabindex="-1"
              :data-focused="list.focusedId.value === id(row)"
              :data-selected="list.selection.isSelected(id(row))"
            >
              <slot name="card" :row="row">
                <strong>
                  <a v-if="rowHref(row) !== undefined" class="ui-list__rowlink" :href="rowHref(row)" @click="onRowLinkClick(row, $event)">{{ name(row) }}</a>
                  <template v-else>{{ name(row) }}</template>
                </strong>
              </slot>
            </li>
          </ul>
        </section>
      </div>
    </template>
    </div>
    </template>
    <template #side>
    <div v-if="side === 'map'" class="ui-list__side ui-list__map">
      <slot name="map" :rows="list.rows.value" :active-id="activeId" :hovered-id="hoveredId" :select="select" :hover="hover" />
    </div>
    <div v-if="side === 'calendar'" class="ui-list__side ui-list__calendar">
      <slot name="calendar" :rows="list.rows.value" :active-id="activeId" :hovered-id="hoveredId" :select="select" :hover="hover" />
    </div>
    <div v-if="side === 'pane'" class="ui-list__side ui-list__sidepane" role="region" :aria-label="sideLabel" :data-view="view">
      <slot :name="`view-${view}`" :rows="list.rows.value" :list="list" :active-id="activeId" :hovered-id="hoveredId" :select="select" :hover="hover" />
    </div>
    </template>
    </UiSplit>
    <!-- The calendar alone has no rows beside it, so it is not in the split. -->
    <div v-if="view === 'calendar' && showRows" class="ui-list__side ui-list__calendar">
      <slot name="calendar" :rows="list.rows.value" :active-id="activeId" :hovered-id="hoveredId" :select="select" :hover="hover" />
    </div>
    <div ref="notice" class="ui-list__notice" role="status" data-list-notice :data-kind="list.notice.value?.kind">
      <template v-if="list.notice.value">
        <span>{{ list.notice.value.message }}</span>
        <ul v-if="list.notice.value.failures.length > 0" class="ui-list__failures" data-list-failures>
          <li v-for="failure in list.notice.value.failures" :key="failure.id">{{ failure.name }}: {{ failure.reason }}</li>
        </ul>
        <button v-if="list.notice.value.undo" type="button" class="ui-list__btn" data-list-undo :disabled="list.changeBusy.value" @click="undoChange">{{ text.undo }}</button>
        <button type="button" class="ui-list__btn" data-list-notice-dismiss @click="list.dismissNotice()">{{ text.dismiss }}</button>
      </template>
    </div>
    <div
      v-if="list.helpOpen.value"
      ref="help"
      class="ui-list__help"
      role="dialog"
      aria-modal="true"
      :aria-labelledby="helpTitle"
      tabindex="-1"
      data-list-shortcuts
      @keydown="helpKey"
    >
      <h2 :id="helpTitle" class="ui-list__help-title">{{ text.shortcutsTitle }}</h2>
      <dl class="ui-list__help-keys">
        <div v-for="row in shortcutRows" :key="row.label" class="ui-list__help-row">
          <dt><template v-for="(cap, at) in row.keys.flatMap((binding) => formatKeys(binding))" :key="at"><kbd>{{ cap }}</kbd>{{ " " }}</template></dt>
          <dd>{{ row.label }}</dd>
        </div>
      </dl>
      <button type="button" class="ui-list__btn" data-list-shortcuts-close @click="closeHelp()">{{ text.close }}</button>
    </div>
  </div>
</template>
