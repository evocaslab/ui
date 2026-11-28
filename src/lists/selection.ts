import { computed, reactive, type ComputedRef } from "vue";

import { rowsForTarget } from "./csv";
import type { ListDefinition, ListQuery, SelectionTarget } from "./listDefinition";
import type { List } from "./useList";

/** The rows get checkboxes: the definition has bulk actions or is `selectable`. */
export function hasSelection<R>(definition: ListDefinition<R>): boolean {
  return definition.selectable === true || (definition.bulkActions ?? []).length > 0;
}

/**
 * The ids of the picked rows. A pick by row covers every page; "all matching" can only name the rows it is given:
 * `rows` (every matching row, e.g. from `list.fetchAll`) or else the rows on screen, minus the ones the user unticked.
 */
export function selectedIds<R>(list: Pick<List<R>, "definition" | "query" | "rows" | "selection">, rows?: readonly R[]): string[] {
  const target = list.selection.target(list.query);
  if (target.mode === "ids") return [...target.ids];
  return rowsForTarget(list.definition, rows ?? list.rows.value, target).map((row) => list.definition.rowId(row));
}

export interface ListSelection {
  /** Count of selected rows given how many rows match the query. */
  count: (total: number) => number;
  isSelected: (id: string) => boolean;
  toggle: (id: string) => void;
  /**
   * Shift+click: give every row between the last toggled row and `id` (in `ids` order, the shown page) the state the
   * last toggled row has. Without an anchor in `ids` it is a plain toggle.
   */
  toggleRange: (ids: readonly string[], id: string) => void;
  /** Select the shown page (or clear it when every shown row is already selected). */
  togglePage: (ids: readonly string[]) => void;
  /** "Select all N matching": every row of the query, even on other pages; toggling a row then excludes it. */
  selectAllMatching: () => void;
  clear: () => void;
  readonly allMatching: boolean;
  readonly any: ComputedRef<boolean>;
  /** What a bulk action receives. */
  target: (query: ListQuery) => SelectionTarget;
  /** Some rows of the page are selected but not all (the header checkbox is indeterminate). */
  pageState: (ids: readonly string[]) => "none" | "some" | "all";
}

/** The ids from `a` to `b` in `ids` order (either direction), or null when one of them is not in `ids`. */
function rangeBetween(ids: readonly string[], a: string, b: string): readonly string[] | null {
  const from = ids.indexOf(a);
  const to = ids.indexOf(b);
  return from < 0 || to < 0 ? null : ids.slice(Math.min(from, to), Math.max(from, to) + 1);
}

/** Selection by ids, or "all matching" with the ids the user unticked. Pure state; a list resets it on filter change. */
export function createSelection(): ListSelection {
  const state = reactive({ ids: new Set<string>(), allMatching: false });
  let anchor: string | null = null;
  const selected = (id: string): boolean => (state.allMatching ? !state.ids.has(id) : state.ids.has(id));
  const flip = (id: string): void => {
    if (state.ids.has(id)) state.ids.delete(id);
    else state.ids.add(id);
  };
  return {
    count: (total) => (state.allMatching ? Math.max(0, total - state.ids.size) : state.ids.size),
    isSelected: selected,
    toggle(id) {
      flip(id);
      anchor = id;
    },
    toggleRange(ids, id) {
      const range = anchor === null ? null : rangeBetween(ids, anchor, id);
      const want = anchor !== null && selected(anchor);
      (range?.filter((key) => selected(key) !== want) ?? [id]).forEach(flip);
      anchor = id;
    },
    togglePage(ids) {
      const all = ids.length > 0 && ids.every(selected);
      for (const id of ids) {
        if (selected(id) === all) flip(id);
      }
    },
    selectAllMatching() {
      state.allMatching = true;
      state.ids.clear();
    },
    clear() {
      anchor = null;
      state.allMatching = false;
      state.ids.clear();
    },
    get allMatching() {
      return state.allMatching;
    },
    any: computed(() => state.allMatching || state.ids.size > 0),
    target: (query) =>
      state.allMatching
        ? { mode: "matching", query: { ...query }, excluded: [...state.ids] }
        : { mode: "ids", ids: [...state.ids] },
    pageState(ids) {
      const chosen = ids.filter(selected).length;
      return chosen === 0 ? "none" : chosen === ids.length ? "all" : "some";
    },
  };
}
