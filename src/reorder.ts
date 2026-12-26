// Putting a list in order: by dragging a row by its handle (`useReorder`), or by key (`UiDragHandle` and `moveItem`).
import { ref } from "vue";

/** Where a key asks a row to go: one place up or down, or to an end. */
export type DragMove = "up" | "down" | "first" | "last";

/** Moves the item at `from` to `to` in place; out-of-range or equal indexes change nothing. */
export function moveItem(list: unknown[], from: number, to: number): void {
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) return;
  const [item] = list.splice(from, 1);
  if (item !== undefined) list.splice(to, 0, item);
}

/** The index a `move` of `UiDragHandle` leads to, kept inside the list. */
export function moveTarget(index: number, move: DragMove, length: number): number {
  const to = { up: index - 1, down: index + 1, first: 0, last: length - 1 }[move];
  return Math.min(Math.max(to, 0), Math.max(length - 1, 0));
}

// Not a text type: a row dropped on a text field must not type anything into it.
const DRAG_TYPE = "application/x-evocaslab-row";

/**
 * Drag and drop for one list: `v-bind="handle(i)"` on the part of a row that is dragged, `v-bind="row(i)"` on the row.
 * `move(from, to)` is called on a drop. `dragged` and `over` are the indexes to style. A list ignores rows of another
 * list, so lists may be nested.
 */
export function useReorder(move: (from: number, to: number) => void) {
  const dragged = ref<number>();
  const over = ref<number>();

  function reset(): void {
    dragged.value = undefined;
    over.value = undefined;
  }

  function handle(index: number) {
    return {
      draggable: true,
      onDragstart(event: Pick<DragEvent, "stopPropagation" | "dataTransfer" | "currentTarget">): void {
        event.stopPropagation();
        dragged.value = index;
        const transfer = event.dataTransfer;
        if (transfer === null) return;
        transfer.setData(DRAG_TYPE, String(index));
        transfer.effectAllowed = "move";
        const target = event.currentTarget;
        const row = target instanceof HTMLElement ? target.closest("li") : null;
        if (row !== null) transfer.setDragImage(row, 0, 0);
      },
      onDragend: reset,
    };
  }

  function row(index: number) {
    return {
      onDragover(event: Pick<DragEvent, "preventDefault" | "stopPropagation">): void {
        if (dragged.value === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        over.value = index;
      },
      onDrop(event: Pick<DragEvent, "preventDefault" | "stopPropagation">): void {
        const from = dragged.value;
        if (from === undefined) return;
        event.preventDefault();
        event.stopPropagation();
        reset();
        move(from, index);
      },
    };
  }

  return { over, dragged, handle, row };
}
