import { computed, type ComputedRef } from "vue";

import type { List } from "./lists/useList";

/** One task on a `UiQuadrantBoard`; extra fields pass through to the `item` slot. */
export interface QuadrantItem {
  id: string | number;
  title: string;
  quadrant: string;
  done?: boolean;
}

/** One named quadrant; `key` is what `QuadrantItem.quadrant` refers to. */
export interface Quadrant {
  key: string;
  title: string;
  hint?: string;
}

/**
 * The visible rows of a list engine (search, filters, sort and page applied) as board items, through the app's
 * `toItem`; a row mapped to `null` is left off the board. Feed the result to `UiQuadrantBoard`'s `items`.
 */
export function useQuadrantItems<R, T extends QuadrantItem>(list: Pick<List<R>, "rows">, toItem: (row: R) => T | null): ComputedRef<T[]> {
  return computed(() => list.rows.value.flatMap((row) => toItem(row) ?? []));
}
