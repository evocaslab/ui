import { ref, type Ref } from "vue";

import { columnLabel, type BulkAction, type BulkResult, type CellEdit, type ListColumn, type ListDefinition, type ListQuery, type SelectionTarget } from "./listDefinition";
import { cellText } from "./listGroups";
import { fmt, type ListText } from "./listText";
import type { ListSelection } from "./selection";
import { logTechnical, userCause } from "./userError";

/** What the list says after a change (an inline edit, a bulk action, an undo); `UiListView` shows it with Undo. */
export interface ListNotice {
  /** `done`: the change went through; `failed`: some or all of it failed; `undone`: Undo went through. */
  kind: "done" | "failed" | "undone";
  message: string;
  /** Rows a bulk action could not change, named, with the action's reason. */
  failures: { id: string; name: string; reason: string }[];
  /** Reverses the change; absent when it cannot be undone (or was just undone). */
  undo?: (() => Promise<void>) | undefined;
}

/** Inline edit, bulk actions with their result summary, and the notice with Undo. */
export interface ListChanges<R> {
  /** The last change's summary; null when there is nothing to say. */
  notice: Ref<ListNotice | null>;
  dismissNotice: () => void;
  /** True while a bulk action or an undo runs; the bulk buttons are disabled. */
  changeBusy: Ref<boolean>;
  /** Run a bulk action on the selection; a `BulkResult` it returns becomes the notice (done, failed and why, Undo). */
  runBulk: (action: BulkAction) => Promise<void>;
  /**
   * Save an inline edit through the column's `edit.save`. Rejects with the page's error (the cell shows it); on success
   * the notice names the change and Undo saves the previous value.
   */
  saveCell: (row: R, column: ListColumn<R>, value: string | boolean) => Promise<void>;
}

/** The value an editor starts from: the edit's `value`, else the row's field (`=== true` for a checkbox). */
export function editValue<R>(edit: CellEdit<R>, row: R, key: string): string | boolean {
  const raw: unknown = Reflect.get(Object(row), key);
  if (edit.kind === "boolean") return edit.value?.(row) ?? raw === true;
  return edit.value?.(row) ?? (raw === undefined || raw === null ? "" : String(raw));
}

function saveEdit<R>(edit: CellEdit<R>, row: R, value: string | boolean): Promise<void> {
  if (edit.kind === "boolean") return edit.save(row, value === true);
  return edit.save(row, String(value));
}

/** The edit with something to do after each save; Undo saves through the same edit, so it counts too. */
export function afterSave<R>(edit: CellEdit<R>, done: (row: R) => unknown): CellEdit<R> {
  const then = async (row: R, saved: Promise<void>): Promise<void> => {
    await saved;
    await done(row);
  };
  if (edit.kind === "boolean") return { ...edit, save: (row: R, value: boolean) => then(row, edit.save(row, value)) };
  return { ...edit, save: (row: R, value: string) => then(row, edit.save(row, value)) };
}

/** A `BulkResult` as the action returned it, or null when it returned something else (no summary then). */
export function asBulkResult(value: unknown): BulkResult | null {
  if (typeof value !== "object" || value === null) return null;
  const done: unknown = Reflect.get(value, "done");
  if (typeof done !== "number") return null;
  const failed: unknown = Reflect.get(value, "failed");
  const items: unknown[] = Array.isArray(failed) ? failed : [];
  const rows = items.flatMap((item) => {
    if (typeof item !== "object" || item === null) return [];
    const id: unknown = Reflect.get(item, "id");
    const reason: unknown = Reflect.get(item, "reason");
    return typeof id === "string" ? [{ id, reason: typeof reason === "string" ? reason : "" }] : [];
  });
  return { done, failed: rows };
}

/** The user-facing cause of an error, or the generic text (the technical error goes to the console). */
function reasonOf(error: unknown, text: ListText, where: string): string {
  logTechnical(error, where);
  const cause = userCause(error);
  return cause === "" ? text.changeFailed : cause;
}

interface ChangesContext<R> {
  definition: ListDefinition<R>;
  rows: Ref<readonly R[]>;
  query: ListQuery;
  selection: ListSelection;
  text: ListText;
}

/** The row's name (the pinned or first column) for messages; a row not on screen is named by its id. */
function nameOf<R>(definition: ListDefinition<R>, rows: readonly R[], id: string): string {
  const row = rows.find((candidate) => definition.rowId(candidate) === id);
  const first = definition.columns.find((column) => column.pinned === true) ?? definition.columns[0];
  return row === undefined || first === undefined ? id : cellText(row, first);
}

interface NoticeState {
  notice: Ref<ListNotice | null>;
  changeBusy: Ref<boolean>;
  text: ListText;
}

/** An undo for the notice: runs `reverse`, then the notice says "Undone" (no second undo) or names why it failed. */
function undoWith(state: NoticeState, reverse: () => unknown): () => Promise<void> {
  const { notice, changeBusy, text } = state;
  return async () => {
    changeBusy.value = true;
    try {
      await Promise.resolve(reverse());
      notice.value = { kind: "undone", message: text.changeUndone, failures: [] };
    } catch (error) {
      notice.value = { kind: "failed", message: fmt(text.undoFailed, { error: reasonOf(error, text, "undo") }), failures: [] };
    } finally {
      changeBusy.value = false;
    }
  };
}

/** The summary of a bulk run: done and failed counts, each failed row named with its reason, Undo when offered. */
function bulkNotice<R>(context: ChangesContext<R>, state: NoticeState, run: { action: BulkAction; target: SelectionTarget; result: BulkResult }): ListNotice {
  const { action, target, result } = run;
  const { text } = context;
  const failures = (result.failed ?? []).map((item) => ({
    id: item.id,
    name: nameOf(context.definition, context.rows.value, item.id),
    reason: item.reason === "" ? text.changeFailed : item.reason,
  }));
  const message = fmt(failures.length > 0 ? text.bulkDoneFailed : text.bulkDone, { action: action.label, done: result.done, failed: failures.length });
  const { undo } = action;
  return {
    kind: failures.length > 0 ? "failed" : "done",
    message,
    failures,
    undo: undo === undefined || result.done === 0 ? undefined : undoWith(state, () => undo(target, result)),
  };
}

/** Saves an inline edit and says so in the notice; for the list, and for the facts of one record (`UiRecordFacts`). */
export function cellSaver<R>(definition: ListDefinition<R>, state: NoticeState): ListChanges<R>["saveCell"] {
  const { notice, text } = state;
  return async (row, column, value) => {
    const { edit } = column;
    if (edit === undefined) return;
    const before = editValue(edit, row, column.key);
    await saveEdit(edit, row, value);
    notice.value = {
      kind: "done",
      message: fmt(text.cellSaved, { column: columnLabel(column), n: nameOf(definition, [row], definition.rowId(row)) }),
      failures: [],
      undo: undoWith(state, () => saveEdit(edit, row, before)),
    };
  };
}

export function createListChanges<R>(context: ChangesContext<R>): ListChanges<R> {
  const { definition, query, selection, text } = context;
  const notice = ref<ListNotice | null>(null);
  const changeBusy = ref(false);
  const state: NoticeState = { notice, changeBusy, text };

  async function runBulk(action: BulkAction): Promise<void> {
    if (changeBusy.value) return;
    const target = selection.target(query);
    changeBusy.value = true;
    try {
      const result = asBulkResult(await Promise.resolve(action.run(target)));
      if (result === null) return;
      notice.value = bulkNotice(context, state, { action, target, result });
      // Only the failed rows stay selected, so a retry runs on them alone; a clean run clears the selection.
      const failedIds = (result.failed ?? []).map((item) => item.id);
      selection.clear();
      for (const id of failedIds) selection.toggle(id);
    } catch (error) {
      notice.value = { kind: "failed", message: fmt(text.bulkFailed, { action: action.label, error: reasonOf(error, text, `bulk action ${action.key}`) }), failures: [] };
    } finally {
      changeBusy.value = false;
    }
  }

  return {
    notice,
    dismissNotice: () => {
      notice.value = null;
    },
    changeBusy,
    runBulk,
    saveCell: cellSaver(definition, state),
  };
}

/** The message of a failed inline save, for the cell (`userCause`, else the generic text). */
export function editError(error: unknown, text: ListText): string {
  return fmt(text.cellSaveFailed, { error: reasonOf(error, text, "inline edit") });
}
