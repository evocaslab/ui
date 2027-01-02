// UiActionButton, UiIconButton, UiDragHandle, useReorder and the spacing scale.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

import { moveItem, moveTarget, UiActionButton, UiDragHandle, UiIconButton, useReorder } from "../src";
import { axeOptions, cleanup, mountAttached, setProps } from "./helpers";

afterEach(cleanup);
const ICON = "M6 19a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V7H6v12Z";

describe("icon style", () => {
  const rule = (file: string, selector: string): string => {
    const css = readFileSync(`src/${file}`, "utf8");
    return css.slice(css.indexOf(`${selector} {`)).split("}")[0] ?? "";
  };

  it.each([
    ["actions.css", ".ui-action__icon"],
    ["tabs.css", ".ui-tabs__icon path"],
  ])("%s draws %s filled, and outlined when the app sets the variables", (file, selector) => {
    const body = rule(file, selector);
    expect(body).toContain("fill: var(--ui-icon-fill, currentColor)");
    expect(body).toContain("stroke: var(--ui-icon-stroke, none)");
    expect(body).toContain("stroke-width: var(--ui-icon-stroke-width, 2)");
  });

  it("keeps the drag handle's grip filled", () => {
    expect(rule("actions.css", ".ui-action--handle .ui-action__icon")).toContain("fill: currentColor; stroke: none");
  });
});

describe("UiIconButton", () => {
  it("is named by `name` and described by the tooltip, and passes click through", async () => {
    let clicks = 0;
    const wrapper = mountAttached(UiIconButton, { props: { icon: ICON, name: "Delete row 3", tip: "Delete", onClick: () => (clicks += 1) } });
    const button = wrapper.get("button");
    expect(button.attributes("aria-label")).toBe("Delete row 3");
    expect(button.attributes("aria-describedby")).toBeDefined();
    await button.trigger("click");
    expect(clicks).toBe(1);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("while busy shows a spinner, keeps its name and the focus, and ignores presses", async () => {
    let clicks = 0;
    const wrapper = mountAttached(UiIconButton, { props: { icon: ICON, name: "Delete row 3", tip: "Delete", busy: true, onClick: () => (clicks += 1) } });
    const button = wrapper.get<HTMLButtonElement>("button");
    button.element.focus();
    await button.trigger("click");
    expect(clicks).toBe(0);
    expect(document.activeElement).toBe(button.element);
    expect(button.element.disabled).toBe(false);
    expect(button.attributes("aria-label")).toBe("Delete row 3");
    expect(button.attributes("aria-busy")).toBe("true");
    expect(button.attributes("aria-disabled")).toBe("true");
    expect(button.find(".ui-action__spinner").exists()).toBe(true);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await setProps(wrapper, { busy: false });
    await button.trigger("click");
    expect(clicks).toBe(1);
  });

  it("marks danger and disabled", () => {
    const wrapper = mountAttached(UiIconButton, { props: { icon: ICON, name: "Delete", tip: "Delete", variant: "danger", disabled: true } });
    expect(wrapper.get("button").classes()).toContain("ui-action--danger");
    expect(wrapper.get("button").attributes("disabled")).toBeDefined();
  });
});

describe("UiActionButton", () => {
  it("is busy and ignores clicks while the promise of onClick is pending", async () => {
    let release: () => void = () => undefined;
    let calls = 0;
    const onClick = (): Promise<void> => {
      calls += 1;
      return new Promise((done) => {
        release = done;
      });
    };
    const wrapper = mountAttached(UiActionButton, { props: { icon: ICON, onClick }, slots: { default: "Save" } });
    await wrapper.get("button").trigger("click");
    expect(wrapper.get("button").attributes("aria-busy")).toBe("true");
    expect(wrapper.get("button").attributes("aria-disabled")).toBe("true");
    await wrapper.get("button").trigger("click");
    expect(calls).toBe(1);
    release();
    await flushPromises();
    expect(wrapper.get("button").attributes("aria-busy")).toBeUndefined();
  });

  it("has the focus again when the work ends, but never takes it from where the user went", async () => {
    const wrapper = mountAttached(UiActionButton, { props: { busy: false }, slots: { default: "Save" } });
    const button = wrapper.get("button").element as HTMLButtonElement; // reason: the selector names the element
    const other = document.createElement("input");
    document.body.append(other);

    button.focus();
    await setProps(wrapper, { busy: true });
    // A browser drops the focus of a button that becomes disabled; jsdom does not.
    button.blur();
    await setProps(wrapper, { busy: false });
    await flushPromises();
    expect(document.activeElement).toBe(button);

    await setProps(wrapper, { busy: true });
    other.focus();
    await setProps(wrapper, { busy: false });
    await flushPromises();
    expect(document.activeElement).toBe(other);
  });

  it("leaves the focus where it is after a press elsewhere, and never scrolls back to the button", async () => {
    const wrapper = mountAttached(UiActionButton, { props: { busy: false }, slots: { default: "Save" } });
    const button = wrapper.get("button").element as HTMLButtonElement; // reason: the selector names the element
    const focus = vi.spyOn(button, "focus");
    const work = async (during: () => void): Promise<void> => {
      button.focus();
      focus.mockClear();
      await setProps(wrapper, { busy: true });
      button.blur();
      during();
      await setProps(wrapper, { busy: false });
      await flushPromises();
    };

    // On a text or an empty place: it takes no focus itself, so the focus is on the page as if it had been dropped.
    await work(() => document.body.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(focus).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);

    // An impatient press on the button itself is not a move away, and the page stays where it was scrolled to.
    await work(() => button.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true });
    expect(document.activeElement).toBe(button);
  });

  it("fades what is off, but not what works: its label must stay readable", () => {
    const css = readFileSync(`${process.cwd()}/src/actions.css`, "utf8");
    expect(css).toContain('.ui-action:is(:disabled, [aria-disabled="true"]):not([aria-busy="true"]) { opacity: 0.6;');
  });

  it("wraps a long label inside its box instead of running past it", () => {
    const css = readFileSync(`${process.cwd()}/src/actions.css`, "utf8");
    expect(/^\.ui-action \{[^}]*\}/mu.exec(css)?.[0]).toContain("max-width: 100%");
    expect(/^\.ui-action__text \{[^}]*\}/mu.exec(css)?.[0]).toContain("overflow-wrap: break-word");
  });

  it("follows `busy`, names the key hint and passes axe", async () => {
    const wrapper = mountAttached(UiActionButton, { props: { busy: true, hint: "Esc" }, slots: { default: "Cancel" } });
    expect(wrapper.get("button").attributes("aria-busy")).toBe("true");
    expect(wrapper.get("button").attributes("aria-keyshortcuts")).toBe("Escape");
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });
});

describe("UiDragHandle", () => {
  it("emits the move of an arrow, Home or End key and leaves other keys and modified keys alone", async () => {
    const wrapper = mountAttached(UiDragHandle, { props: { label: "Move row 2", hint: "Press Up or Down" } });
    const button = wrapper.get("button");
    for (const key of ["ArrowUp", "ArrowDown", "Home", "End", "a"]) await button.trigger("keydown", { key });
    await button.trigger("keydown", { key: "ArrowUp", ctrlKey: true });
    expect(wrapper.emitted("move")).toEqual([["up"], ["down"], ["first"], ["last"]]);
    expect(button.attributes("aria-describedby")).toBeDefined();
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
  });

  it("does nothing when disabled", async () => {
    const wrapper = mountAttached(UiDragHandle, { props: { label: "Move", disabled: true } });
    await wrapper.get("button").trigger("keydown", { key: "ArrowUp" });
    expect(wrapper.emitted("move")).toBeUndefined();
  });

  it("keeps the focus on the handle after a move", async () => {
    const wrapper = mountAttached(UiDragHandle, { props: { label: "Move" } });
    const button = wrapper.get<HTMLButtonElement>("button");
    button.element.focus();
    await button.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(button.element);
  });

  it("opens tap move buttons on click, emits move on tap, and Escape returns focus", async () => {
    const wrapper = mountAttached(UiDragHandle, { props: { label: "Move row 2" } });
    const button = wrapper.get<HTMLButtonElement>("button");
    expect(button.attributes("aria-expanded")).toBe("false");
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    await wrapper.get('[data-drag-move="up"]').trigger("click");
    await wrapper.get('[data-drag-move="down"]').trigger("click");
    await wrapper.get('[data-drag-move="first"]').trigger("click");
    await wrapper.get('[data-drag-move="last"]').trigger("click");
    expect(wrapper.emitted("move")).toEqual([["up"], ["down"], ["first"], ["last"]]);
    expect((await axe.run(wrapper.element, axeOptions)).violations).toEqual([]);
    await wrapper.get('[data-drag-move="up"]').trigger("keydown", { key: "Escape" });
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(button.element);
  });

  it("does not open tap move buttons when disabled", async () => {
    const wrapper = mountAttached(UiDragHandle, { props: { label: "Move", disabled: true } });
    await wrapper.get("button").trigger("click");
    expect(wrapper.find("[data-drag-move]").exists()).toBe(false);
  });
});

describe("moveItem, moveTarget and useReorder", () => {
  it("moves an item and ignores out-of-range indexes", () => {
    const list = ["a", "b", "c"];
    moveItem(list, 0, 2);
    expect(list).toEqual(["b", "c", "a"]);
    moveItem(list, 5, 0);
    moveItem(list, 0, -1);
    expect(list).toEqual(["b", "c", "a"]);
  });

  it("keeps a key move inside the list", () => {
    expect(moveTarget(0, "up", 3)).toBe(0);
    expect(moveTarget(1, "down", 3)).toBe(2);
    expect(moveTarget(2, "down", 3)).toBe(2);
    expect(moveTarget(1, "first", 3)).toBe(0);
    expect(moveTarget(0, "last", 3)).toBe(2);
    expect(moveTarget(0, "last", 0)).toBe(0);
  });

  it("calls move on a drop of a dragged row, and ignores a drop with nothing dragged", () => {
    const moves: [number, number][] = [];
    const { handle, row, dragged } = useReorder((from, to) => moves.push([from, to]));
    const event = () => new Event("drop", { cancelable: true });
    row(1).onDrop(event());
    expect(moves).toEqual([]);
    handle(0).onDragstart(Object.assign(new Event("dragstart"), { dataTransfer: null }));
    expect(dragged.value).toBe(0);
    row(2).onDrop(event());
    expect(moves).toEqual([[0, 2]]);
    expect(dragged.value).toBeUndefined();
  });
});

describe("spacing scale", () => {
  it("defines the steps the buttons use", () => {
    const css = readFileSync("src/spacing.css", "utf8");
    for (const step of [1, 2, 3, 4, 5, 6, 8]) expect(css).toContain(`--ui-space-${step}:`);
    expect(readFileSync("src/actions.css", "utf8")).toContain("var(--ui-space-2)");
  });
});
