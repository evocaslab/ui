import type { ListColumn, ListDefinition } from "./listDefinition";

/** One group of rows on screen: the column's value (text as shown, "" for an empty cell), its rows and a subtotal. */
export interface RowGroup<R> {
  value: string;
  rows: R[];
  /** `definition.groupSummary` for this group, or "" without one. */
  summary: string;
}

/** The text a cell shows: the column's `value`, else the row's field as a string. */
export function cellText<R>(row: R, column: ListColumn<R>): string {
  if (column.value !== undefined) return column.value(row);
  const raw: unknown = Reflect.get(Object(row), column.key);
  return raw === undefined || raw === null ? "" : String(raw);
}

/**
 * The rows split by the text of column `key`, in the order each value first appears (a list sorted by that column
 * gets one group per value). Unknown column: one group of every row, value "".
 */
export function groupRows<R>(definition: ListDefinition<R>, rows: readonly R[], key: string): RowGroup<R>[] {
  const column = definition.columns.find((candidate) => candidate.key === key);
  const groups = new Map<string, R[]>();
  for (const row of rows) {
    const value = column === undefined ? "" : cellText(row, column);
    const members = groups.get(value);
    if (members === undefined) groups.set(value, [row]);
    else members.push(row);
  }
  return [...groups.entries()].map(([value, members]) => ({
    value,
    rows: members,
    summary: definition.groupSummary?.(members, { key, value }) ?? "",
  }));
}
