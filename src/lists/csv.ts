import { columnLabel, type ListColumn, type ListDefinition, type SelectionTarget } from "./listDefinition";

const BOM = "﻿";
const FORMULA_START = /^[=+\-@\t\r]/;

function cellText<R>(column: ListColumn<R>, row: R): string {
  if (column.value !== undefined) return column.value(row);
  const raw: unknown = (row as Record<string, unknown>)[column.key]; // reason: rows are plain records keyed by column
  return raw === undefined || raw === null ? "" : String(raw);
}

function quote(cell: string): string {
  // A cell a spreadsheet would run as a formula gets a leading apostrophe.
  const safe = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return `"${safe.replaceAll('"', '""')}"`;
}

/** CSV text: a BOM, the column labels, then one line per row, every cell quoted, CRLF between lines. */
export function toCsv<R>(columns: readonly ListColumn<R>[], rows: readonly R[]): string {
  const lines = [columns.map((column) => quote(columnLabel(column))).join(",")];
  for (const row of rows) lines.push(columns.map((column) => quote(cellText(column, row))).join(","));
  return BOM + lines.join("\r\n") + "\r\n";
}

/** Tab-separated text for the clipboard (a spreadsheet pastes it as a table): labels, then rows; tabs and line breaks in a cell become spaces. */
export function toTsv<R>(columns: readonly ListColumn<R>[], rows: readonly R[]): string {
  const clean = (cell: string): string => cell.replaceAll(/[\t\r\n]+/gu, " ");
  const lines = [columns.map((column) => clean(columnLabel(column))).join("\t")];
  for (const row of rows) lines.push(columns.map((column) => clean(cellText(column, row))).join("\t"));
  return lines.join("\n") + "\n";
}

/** The fetched rows narrowed to what the selection stands for: its ids, all but the unticked ones, or everything. */
export function rowsForTarget<R>(definition: ListDefinition<R>, rows: readonly R[], target: SelectionTarget | null): R[] {
  if (target === null) return [...rows];
  if (target.mode === "ids") {
    const ids = new Set(target.ids);
    return rows.filter((row) => ids.has(definition.rowId(row)));
  }
  const excluded = new Set(target.excluded);
  return rows.filter((row) => !excluded.has(definition.rowId(row)));
}
