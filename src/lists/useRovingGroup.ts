import { onBeforeUnmount, onMounted, type Ref } from "vue";

const FOCUSABLE = "button, input, select, textarea, summary, a[href], [tabindex]";
/** Elements whose `tabindex` the roving wrote: an element that came with a negative one of its own stays out. */
const managed = new WeakSet<HTMLElement>();
/** `tabindex` itself is not watched, so writing it does not loop. */
const WATCHED = ["disabled", "hidden", "open", "class", "style", "data-more"];

/** One toolbar: its root, the selector of its groups and each group's remembered tab stop. */
interface Roving {
  root: HTMLElement;
  groupSelector: string;
  last: WeakMap<Element, HTMLElement>;
}

/**
 * Roving tabindex over the labelled groups of a toolbar (WAI-ARIA toolbar pattern): each group under `root` that
 * matches `groupSelector` keeps one control in the Tab order (the last one focused, at first the first one), so Tab and
 * Shift+Tab move from group to group, and Left/Right (mirrored in a right-to-left group), Home and End move the focus
 * among that group's controls. A text field or select keeps its arrows, so it is a Tab stop of its own, beside the
 * group's one stop for the other controls.
 *
 * A group's controls are its focusable, enabled, visible elements, read anew on every key, focus and DOM change (slot
 * content comes and goes), minus anything inside a nested disclosure's panel (`<details>` content: an open filters or
 * saved-views panel keeps its own keyboard and its natural Tab order) or a dialog. Arrow keys are left alone in a text
 * field, a select or a textarea (the caret and the choice need them), on the summary of an open disclosure, with a
 * modifier key, and when a handler inside already called `preventDefault`.
 */
export function useRovingGroups(root: Ref<HTMLElement | null>, groupSelector: string): void {
  let stop: (() => void) | undefined;
  onMounted(() => {
    if (root.value !== null) stop = listen({ root: root.value, groupSelector, last: new WeakMap() });
  });
  onBeforeUnmount(() => stop?.());
}

/** Wire the handlers to the root and re-apply the tab stops on DOM changes and resizes; returns the cleanup. */
function listen(roving: Roving): () => void {
  const onFocusIn = (event: FocusEvent): void => focusIn(roving, event);
  const onKeydown = (event: KeyboardEvent): void => keydown(roving, event);
  const applyAll = (): void => {
    for (const group of roving.root.querySelectorAll<HTMLElement>(roving.groupSelector)) apply(roving, group);
  };
  roving.root.addEventListener("focusin", onFocusIn);
  roving.root.addEventListener("keydown", onKeydown);
  const observer = new MutationObserver(applyAll);
  observer.observe(roving.root, { childList: true, subtree: true, attributes: true, attributeFilter: WATCHED });
  globalThis.addEventListener("resize", applyAll);
  applyAll();
  return () => {
    observer.disconnect();
    roving.root.removeEventListener("focusin", onFocusIn);
    roving.root.removeEventListener("keydown", onKeydown);
    globalThis.removeEventListener("resize", applyAll);
  };
}

/**
 * Give `tabindex=0` to each control that needs the arrows itself (a text field, a select) and, among the others, to the
 * remembered one (else the first); `-1` to the rest. A text field must not hold the group's only stop: its arrows never
 * leave it, so the other controls could not be reached by any key.
 */
function apply(roving: Roving, group: HTMLElement): void {
  const items = rovingItems(group, roving.groupSelector);
  const movable = items.filter((item) => !takesArrows(item));
  const remembered = roving.last.get(group);
  const active = remembered !== undefined && movable.includes(remembered) ? remembered : movable[0];
  for (const item of items) {
    managed.add(item);
    item.tabIndex = item === active || takesArrows(item) ? 0 : -1;
  }
}

/** Remember `element` as the group's tab stop; a control with a stop of its own leaves the memory as it is. */
function remember(roving: Roving, group: HTMLElement, element: HTMLElement): void {
  if (!takesArrows(element)) roving.last.set(group, element);
}

function groupOf(roving: Roving, target: EventTarget | null): HTMLElement | undefined {
  if (!(target instanceof HTMLElement)) return undefined;
  const group = target.closest<HTMLElement>(roving.groupSelector);
  return group !== null && roving.root.contains(group) ? group : undefined;
}

function focusIn(roving: Roving, event: FocusEvent): void {
  const group = groupOf(roving, event.target);
  if (group === undefined || !(event.target instanceof HTMLElement)) return;
  if (rovingItems(group, roving.groupSelector).includes(event.target)) remember(roving, group, event.target);
  apply(roving, group);
}

function keydown(roving: Roving, event: KeyboardEvent): void {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const target = event.target;
  const group = groupOf(roving, target);
  if (group === undefined || !(target instanceof HTMLElement) || keepsArrows(target)) return;
  const items = rovingItems(group, roving.groupSelector);
  const to = targetIndex(event.key, items.indexOf(target), { count: items.length, rtl: getComputedStyle(group).direction === "rtl" });
  const next = to === undefined ? undefined : items[to];
  if (next === undefined) return;
  event.preventDefault();
  remember(roving, group, next);
  apply(roving, group);
  next.focus();
}

/** Where a key moves the focus from item `at` of `count` (wrapping), or `undefined` for a key the roving ignores. */
function targetIndex(key: string, at: number, { count, rtl }: { count: number; rtl: boolean }): number | undefined {
  if (at < 0) return undefined;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === (rtl ? "ArrowLeft" : "ArrowRight")) return (at + 1) % count;
  if (key === (rtl ? "ArrowRight" : "ArrowLeft")) return (at - 1 + count) % count;
  return undefined;
}

/** The group's controls in DOM order (see `useRovingGroups`). */
function rovingItems(group: HTMLElement, groupSelector: string): HTMLElement[] {
  return [...group.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    (element) =>
      element.closest(groupSelector) === group &&
      (element.tabIndex >= 0 || managed.has(element)) &&
      !element.matches(":disabled, [type=hidden]") &&
      element.closest("[inert]") === null &&
      !insidePanel(element, group) &&
      element.closest("dialog, [role=dialog]") === null &&
      visible(element),
  );
}

/** Inside a `<details>` of the group anywhere but in that disclosure's own `<summary>`: part of its panel. */
function insidePanel(element: HTMLElement, group: HTMLElement): boolean {
  for (let node = element.parentElement; node !== null && node !== group; node = node.parentElement) {
    if (!(node instanceof HTMLDetailsElement)) continue;
    const summary = node.querySelector(":scope > summary");
    if (summary === null || !summary.contains(element)) return true;
  }
  return false;
}

function visible(element: HTMLElement): boolean {
  // jsdom has no layout (and no `checkVisibility`): count the element as shown there.
  return typeof element.checkVisibility !== "function" || element.checkVisibility();
}

/** A control that needs the arrow keys itself, whatever its state: a text field, a select, a radio. */
function takesArrows(element: HTMLElement): boolean {
  if (element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement || element.isContentEditable) return true;
  return element instanceof HTMLInputElement && !["button", "submit", "reset", "checkbox", "image"].includes(element.type);
}

/** Controls that need the arrow keys themselves, and an open disclosure's summary. */
function keepsArrows(element: HTMLElement): boolean {
  if (takesArrows(element)) return true;
  return element.tagName === "SUMMARY" && element.parentElement instanceof HTMLDetailsElement && element.parentElement.open;
}

/** Options for `useRovingRowControls`. Defaults match `UiListView`'s table rows and controls. */
export interface RovingRowOptions {
  rowSelector?: string;
  containerSelector?: string;
  itemSelector?: string;
}

/**
 * Roving tabindex over the controls inside a table's body rows (`table tbody tr.ui-list__row`): one control stays in
 * the Tab order (the last one focused, at first the first one), so Tab leaves a long table in one press instead of
 * stopping on every row. Left/Right (mirrored in a right-to-left table), Home and End move between row controls, while
 * Up/Down, j/k, x and Enter are left to the list's row shortcuts. Controls inside an open disclosure (`<details>` menu)
 * or inline editor (`[data-cell-editor]`) keep their natural Tab order and keys.
 */
export function useRovingRowControls(root: Ref<HTMLElement | null>, options: RovingRowOptions = {}): void {
  const rowSelector = options.rowSelector ?? "table tbody tr.ui-list__row";
  const containerSelector = options.containerSelector ?? ".ui-list";
  const itemSelector = options.itemSelector ?? FOCUSABLE;
  let stop: (() => void) | undefined;
  onMounted(() => {
    if (root.value !== null) stop = listenRows(root.value, rowSelector, containerSelector, itemSelector);
  });
  onBeforeUnmount(() => stop?.());
}

function listenRows(root: HTMLElement, rowSelector: string, containerSelector: string, itemSelector: string): () => void {
  let last: HTMLElement | undefined;
  const applyRows = (): void => {
    const items = rowControlItems(root, rowSelector, containerSelector, itemSelector);
    const movable = items.filter((item) => !takesArrows(item));
    const active = last !== undefined && movable.includes(last) ? last : movable[0];
    for (const item of items) {
      managed.add(item);
      const nextTabIndex = item === active || takesArrows(item) ? 0 : -1;
      if (item.tabIndex !== nextTabIndex) item.tabIndex = nextTabIndex;
    }
  };
  const onFocusIn = (event: FocusEvent): void => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    const row = rowOf(root, target, rowSelector, containerSelector);
    if (row === undefined) return;
    const items = rowControlItems(root, rowSelector, containerSelector, itemSelector);
    // Focus on the row itself (j/k, Up/Down): its first control becomes the stop, so Tab goes into this row.
    last = items.find((item) => (target === row ? row.contains(item) : item === target) && !takesArrows(item)) ?? last;
    applyRows();
  };
  const onKeydown = (event: KeyboardEvent): void => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    if (!(target instanceof HTMLElement) || keepsArrows(target)) return;
    const row = rowOf(root, target, rowSelector, containerSelector);
    if (row === undefined) return;
    const items = rowControlItems(root, rowSelector, containerSelector, itemSelector);
    const to = targetIndex(event.key, items.indexOf(target), { count: items.length, rtl: getComputedStyle(row).direction === "rtl" });
    const next = to === undefined ? undefined : items[to];
    if (next === undefined) return;
    event.preventDefault();
    if (!takesArrows(next)) last = next;
    applyRows();
    next.focus();
  };
  root.addEventListener("focusin", onFocusIn);
  root.addEventListener("keydown", onKeydown);
  const observer = new MutationObserver(applyRows);
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: WATCHED });
  globalThis.addEventListener("resize", applyRows);
  applyRows();
  return () => {
    observer.disconnect();
    root.removeEventListener("focusin", onFocusIn);
    root.removeEventListener("keydown", onKeydown);
    globalThis.removeEventListener("resize", applyRows);
  };
}

function rowOf(root: HTMLElement, element: HTMLElement, rowSelector: string, containerSelector: string): HTMLElement | undefined {
  const row = element.closest<HTMLElement>(rowSelector);
  if (row === null || !root.contains(row)) return undefined;
  return row.closest("table")?.closest(containerSelector) === root ? row : undefined;
}

function rowControlItems(root: HTMLElement, rowSelector: string, containerSelector: string, itemSelector: string): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(rowSelector)].flatMap((row) => {
    if (row.closest("table")?.closest(containerSelector) !== root) return [];
    return [...row.querySelectorAll<HTMLElement>(itemSelector)].filter(
      (element) =>
        (element.tabIndex >= 0 || managed.has(element)) &&
        !element.matches(":disabled, [type=hidden]") &&
        element.closest("[inert]") === null &&
        element.closest("[data-cell-editor]") === null &&
        !insidePanel(element, row) &&
        element.closest("dialog, [role=dialog]") === null &&
        visible(element),
    );
  });
}
