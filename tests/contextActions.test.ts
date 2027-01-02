// Built-in practice tests of UiContextActions, UiContextMenu, useContextActions and UiClusterBadge
// (B-261204-ui-extra-menu-on-right-click-and-long-press). Test list, one per Done-when line:
//  1. right button opens the menu and suppresses the browser menu on the opted-in element only
//  2. a touch long press (500 ms) opens it; movement, early release and a second finger cancel it; no click follows
//  3. the context-menu key and Shift+F10 open it from the keyboard
//  4. a visible "more" button reaches the same menu (never the only path)
//  5. menu rules: role=menu, first item focused, arrows wrap, Home/End, Escape returns focus, Tab closes, outside closes
//  6. disabled items are skipped and never run; a destructive item is last after a separator; axe is clean
//  7. the badge shows the count (99+ capped), the sentence with plural forms in en and uk, 44 px, forced colours
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { nextTick } from "vue";
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { UiClusterBadge, UiContextActions, uiShellConfigKey, type RowActionItem } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const css = readFileSync(resolve(process.cwd(), "src/contextActions.css"), "utf8");

// Only the timers: faking the clock too freezes event timestamps, and Vue skips events older than their listener.
beforeEach(() => vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] }));
afterEach(() => {
  vi.useRealTimers();
  cleanup();
});

function setup(props: Record<string, unknown> = {}) {
  const run = vi.fn();
  const archived = vi.fn();
  const items: RowActionItem[] = [
    { key: "open", label: "Open", run },
    { key: "archive", label: "Archive", disabled: true, run: archived },
    { key: "copy", label: "Copy", run },
    { key: "delete", label: "Delete", destructive: true, run },
  ];
  const wrapper = mountAttached(UiContextActions, {
    props: { items, focusable: true, ...props },
    slots: { default: "<span>Row</span>" },
  });
  return { wrapper, run, archived, root: wrapper.element as HTMLElement };
}
/** Vue ignores an event stamped at or before the moment its listener was attached: let the clock move on. */
function clockMoves(): void {
  for (const start = performance.now(); performance.now() - start < 5; ) {
    /* wait */
  }
}
const menu = (): HTMLElement | null => document.querySelector<HTMLElement>("[role=menu]");
const labels = (): string[] => [...document.querySelectorAll("[role=menuitem]")].map((item) => item.textContent?.trim() ?? "");
function key(target: Element, name: string, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}
function pointer(target: Element, type: string, init: Record<string, unknown> = {}): void {
  const { pointerType = "touch", pointerId = 1, ...position } = init;
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: 40, clientY: 50, ...position });
  Object.defineProperties(event, { pointerType: { value: pointerType }, pointerId: { value: pointerId } });
  target.dispatchEvent(event);
}

describe("UiContextActions: triggers", () => {
  it("opens on the right mouse button, at the pointer, and suppresses the browser menu there only", async () => {
    const { root } = setup();
    const inside = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: 30, clientY: 20 });
    root.dispatchEvent(inside);
    await nextTick();
    expect(inside.defaultPrevented).toBe(true);
    expect(menu()?.style.left).toBe("30px");
    const outside = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    document.body.dispatchEvent(outside);
    expect(outside.defaultPrevented).toBe(false);
  });

  it("a disabled wrapper leaves the browser menu alone and has no more button", async () => {
    const { root } = setup({ disabled: true });
    const event = new MouseEvent("contextmenu", { bubbles: true, cancelable: true });
    root.dispatchEvent(event);
    await nextTick();
    expect(event.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    expect(root.querySelector(".ui-ctx__more")).toBeNull();
  });

  it("opens on a touch long press of 500 ms, and the click that follows does not activate the element", async () => {
    const { root } = setup();
    const click = vi.fn();
    root.addEventListener("click", click);
    pointer(root, "pointerdown");
    vi.advanceTimersByTime(499);
    await nextTick();
    expect(menu()).toBeNull();
    vi.advanceTimersByTime(2);
    await nextTick();
    expect(menu()).not.toBeNull();
    pointer(root, "pointerup");
    root.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    expect(click).not.toHaveBeenCalled();
  });

  it("does not open when the finger moves, lifts early, or a second finger lands", async () => {
    const { root } = setup();
    pointer(root, "pointerdown");
    pointer(root, "pointermove", { clientX: 80, clientY: 50 });
    vi.advanceTimersByTime(600);
    await nextTick();
    expect(menu()).toBeNull();
    pointer(root, "pointerdown");
    vi.advanceTimersByTime(300);
    pointer(root, "pointerup");
    vi.advanceTimersByTime(600);
    await nextTick();
    expect(menu()).toBeNull();
    pointer(root, "pointerdown", { pointerId: 1 });
    pointer(root, "pointerdown", { pointerId: 2 });
    vi.advanceTimersByTime(600);
    await nextTick();
    expect(menu()).toBeNull();
  });

  it("a mouse press never counts as a long press", async () => {
    const { root } = setup();
    pointer(root, "pointerdown", { pointerType: "mouse" });
    vi.advanceTimersByTime(900);
    await nextTick();
    expect(menu()).toBeNull();
  });

  it("opens from the keyboard with the context-menu key and with Shift+F10, on the focused wrapper only", async () => {
    const { root } = setup();
    root.focus();
    expect(key(root, "ContextMenu").defaultPrevented).toBe(true);
    await nextTick();
    expect(menu()).not.toBeNull();
    key(menu() as HTMLElement, "Escape");
    await nextTick();
    expect(menu()).toBeNull();
    key(root, "F10", { shiftKey: true });
    await nextTick();
    expect(menu()).not.toBeNull();
    key(menu() as HTMLElement, "Escape");
    await nextTick();
    key(root, "F10");
    await nextTick();
    expect(menu()).toBeNull();
  });

  it("a visible more button, named and 44 px, reaches the same menu", async () => {
    const { root } = setup();
    const more = root.querySelector<HTMLButtonElement>(".ui-ctx__more");
    expect(more?.getAttribute("aria-label")).toBe("More actions");
    expect(more?.getAttribute("aria-haspopup")).toBe("menu");
    clockMoves();
    more?.click();
    await nextTick();    expect(labels()).toEqual(["Open", "Archive", "Copy", "Delete"]);
    expect(menu()).not.toBeNull();
    expect(more?.getAttribute("aria-expanded")).toBe("true");
    expect(css).toMatch(/\.ui-ctx__more \{[^}]*min-inline-size: 44px;[^}]*min-block-size: 44px;/u);
  });
});

describe("UiContextActions: the menu", () => {
  async function opened() {
    const made = setup();
    made.root.focus();
    key(made.root, "ContextMenu");
    await nextTick();
    await nextTick();
    clockMoves();
    return made;
  }

  it("is role=menu with a name, focuses the first enabled item and has no axe violations", async () => {
    await opened();
    vi.useRealTimers();
    expect(menu()?.getAttribute("aria-label")).toBe("Actions");
    expect(document.activeElement?.textContent?.trim()).toBe("Open");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("orders a destructive item last after a separator, and marks the disabled one", async () => {
    await opened();
    expect(labels()).toEqual(["Open", "Archive", "Copy", "Delete"]);
    expect(menu()?.querySelectorAll("hr")).toHaveLength(1);
    expect(menu()?.querySelector("hr")?.nextElementSibling?.textContent?.trim()).toBe("Delete");
    expect(document.querySelector("[aria-disabled=true]")?.textContent?.trim()).toBe("Archive");
  });

  it("moves with the arrow keys (skipping the disabled item, wrapping), Home and End", async () => {
    const { root } = await opened();
    const at = (): string => document.activeElement?.textContent?.trim() ?? "";
    key(document.activeElement as Element, "ArrowDown");
    expect(at()).toBe("Copy");
    key(document.activeElement as Element, "ArrowDown");
    expect(at()).toBe("Delete");
    key(document.activeElement as Element, "ArrowDown");
    expect(at()).toBe("Open");
    key(document.activeElement as Element, "ArrowUp");
    expect(at()).toBe("Delete");
    key(document.activeElement as Element, "Home");
    expect(at()).toBe("Open");
    key(document.activeElement as Element, "End");
    expect(at()).toBe("Delete");
    expect(root).toBeTruthy();
  });

  it("Escape closes and returns focus to the element that had it, and is stopped there", async () => {
    const { root } = await opened();
    const parent = vi.fn();
    document.body.addEventListener("keydown", parent);
    key(document.activeElement as Element, "Escape");
    await nextTick();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(root);
    expect(parent).not.toHaveBeenCalled();
    document.body.removeEventListener("keydown", parent);
  });

  it("Tab closes it and keeps focus on the trigger, never in the page behind", async () => {
    const { root } = await opened();
    expect(key(document.activeElement as Element, "Tab").defaultPrevented).toBe(true);
    await nextTick();
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(root);
  });

  it("a press outside closes it", async () => {
    await opened();
    document.body.dispatchEvent(new MouseEvent("pointerdown", { bubbles: true }));
    await nextTick();
    expect(menu()).toBeNull();
  });

  it("choosing an item runs it and closes; a disabled item never runs", async () => {
    const { run, archived } = await opened();
    const items = [...document.querySelectorAll<HTMLElement>("[role=menuitem]")];
    items[1]?.click();
    await nextTick();
    expect(archived).not.toHaveBeenCalled();
    expect(menu()).not.toBeNull();
    items[0]?.click();
    await nextTick();
    expect(run).toHaveBeenCalledTimes(1);
    expect(menu()).toBeNull();
  });

  it("every item is at least 44 px high, and forced colours get a selection rule", () => {
    expect(css).toMatch(/\.ui-ctxmenu__item \{[^}]*min-block-size: 44px;/u);
    expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*SelectedItem/u);
  });

  it("uses a tooltip as aria-label only when it contains the visible label (WCAG 2.5.3)", async () => {
    const { root } = setup({
      items: [
        { key: "open", label: "Open", tooltip: "Cannot run right now", run: vi.fn() },
        { key: "edit", label: "Edit", tooltip: "Edit report 12", run: vi.fn() },
      ],
    });
    root.focus();
    key(root, "ContextMenu");
    await nextTick();
    await nextTick();
    const [open, edit] = [...document.querySelectorAll<HTMLElement>("[role=menuitem]")];
    expect(open?.getAttribute("aria-label")).toBeNull();
    expect(open?.getAttribute("title")).toBe("Cannot run right now");
    expect(edit?.getAttribute("aria-label")).toBe("Edit report 12");
    expect(edit?.getAttribute("title")).toBe("Edit report 12");
  });
});

describe("UiClusterBadge", () => {
  it("shows only the number, capped at 99+, and the sentence is the name and the tooltip", () => {
    const small = mountAttached(UiClusterBadge, { props: { count: 7, locale: "en" } });
    expect(small.text()).toBe("7");
    expect(small.attributes("aria-label")).toBe("7 items in this group");
    expect(small.attributes("title")).toBe("7 items in this group");
    const one = mountAttached(UiClusterBadge, { props: { count: 1, locale: "en" } });
    expect(one.attributes("aria-label")).toBe("1 item in this group");
    const big = mountAttached(UiClusterBadge, { props: { count: 250, locale: "en" } });
    expect(big.text()).toBe("99+");
    expect(big.attributes("aria-label")).toBe("99+: 250 items in this group");
    expect(mountAttached(UiClusterBadge, { props: { count: 99 } }).text()).toBe("99");
  });

  it("uses the plural forms of the locale through the shell text (uk: one, few, many)", () => {
    const text = { clusterBadge: "{n} точка | {n} точки | {n} точок" };
    const name = (count: number): string | undefined =>
      mountAttached(UiClusterBadge, { props: { count, locale: "uk" }, global: { provide: { [uiShellConfigKey as symbol]: { text } } } }).attributes("aria-label");
    expect(name(1)).toBe("1 точка");
    expect(name(3)).toBe("3 точки");
    expect(name(5)).toBe("5 точок");
  });

  it("emits click, and a disabled badge does not; no axe violations", async () => {
    vi.useRealTimers();
    const live = mountAttached(UiClusterBadge, { props: { count: 5, locale: "en" } });
    await live.trigger("click");
    expect(live.emitted("click")).toHaveLength(1);
    const off = mountAttached(UiClusterBadge, { props: { count: 5, locale: "en", disabled: true } });
    expect(off.attributes("disabled")).toBeDefined();
    expect((await axe.run(live.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("is 44 px square, uses variables with system-colour fallbacks and has a forced-colours rule", () => {
    expect(css).toMatch(/\.ui-cluster \{[^}]*min-inline-size: 44px;[^}]*min-block-size: 44px;/u);
    expect(css).toMatch(/background: var\(--ui-cluster-bg, CanvasText\)/u);
    expect(css).toMatch(/color: var\(--ui-cluster-fg, Canvas\)/u);
    expect(css).toMatch(/@media \(forced-colors: active\)[\s\S]*\.ui-cluster/u);
  });
});
