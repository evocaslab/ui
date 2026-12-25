// UiZoomBox and useDiagramZoom: the zoom arithmetic, then the component's buttons, keys, pointer, print and axe.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import axe from "axe-core";
import { h, nextTick } from "vue";
import { afterEach, describe, expect, it } from "vitest";

import {
  clampZoom,
  DIAGRAM_ZOOM_MAX,
  DIAGRAM_ZOOM_MIN,
  DIAGRAM_ZOOM_STEP,
  UiZoomBox,
  uiShellConfigKey,
  wheelZoomFactor,
  zoomScroll,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

describe("clampZoom", () => {
  it("keeps a value inside the default range", () => {
    expect(clampZoom(2)).toBe(2);
    expect(clampZoom(0.2)).toBe(DIAGRAM_ZOOM_MIN);
    expect(clampZoom(100)).toBe(DIAGRAM_ZOOM_MAX);
  });

  it("takes its own bounds and turns a non-finite value into the minimum", () => {
    expect(clampZoom(5, 0.5, 4)).toBe(4);
    expect(clampZoom(0.1, 0.5, 4)).toBe(0.5);
    expect(clampZoom(Number.NaN, 0.5, 4)).toBe(0.5);
    expect(clampZoom(Number.POSITIVE_INFINITY)).toBe(DIAGRAM_ZOOM_MIN);
  });
});

describe("zoomScroll", () => {
  it("keeps the point under the pointer in place when the content doubles", () => {
    // Point 100 px into the box, scrolled by 50: content x 150 becomes 300, so scroll 200 keeps it 100 px in.
    expect(zoomScroll({ scroll: 50, point: 100, from: 1, to: 2 })).toBe(200);
  });

  it("zooming out moves back, but never before the start", () => {
    expect(zoomScroll({ scroll: 200, point: 100, from: 2, to: 1 })).toBe(50);
    expect(zoomScroll({ scroll: 0, point: 100, from: 2, to: 1 })).toBe(0);
  });

  it("is 0 for a non-positive or non-finite scale", () => {
    expect(zoomScroll({ scroll: 50, point: 100, from: 0, to: 2 })).toBe(0);
    expect(zoomScroll({ scroll: 50, point: 100, from: 1, to: Number.NaN })).toBe(0);
  });
});

describe("wheelZoomFactor", () => {
  it("zooms in on wheel up, out on wheel down, faster in lines than in pixels", () => {
    expect(wheelZoomFactor(-100, 0)).toBeGreaterThan(1);
    expect(wheelZoomFactor(100, 0)).toBeLessThan(1);
    expect(wheelZoomFactor(0, 0)).toBe(1);
    expect(wheelZoomFactor(-3, 1)).toBeCloseTo(wheelZoomFactor(-60, 0));
  });
});

afterEach(cleanup);

function picture() {
  return h("svg", { viewBox: "0 0 100 50", role: "img", "aria-label": "Two boxes" }, [h("rect", { x: 0, y: 0, width: 40, height: 50 })]);
}

function box(props: Record<string, unknown> = { title: "Steps" }, options: Record<string, unknown> = {}) {
  return mountAttached(UiZoomBox, { props, slots: { default: picture }, ...options });
}

/** jsdom keeps no scroll offsets: give the box writable ones. */
function scrollable(element: Element): { left: number; top: number } {
  const offsets = { left: 0, top: 0 };
  Object.defineProperty(element, "scrollLeft", { configurable: true, get: () => offsets.left, set: (v: number) => (offsets.left = v) });
  Object.defineProperty(element, "scrollTop", { configurable: true, get: () => offsets.top, set: (v: number) => (offsets.top = v) });
  return offsets;
}

const level = (w: ReturnType<typeof box>): string => w.get("[data-testid=zoom-level]").text();

describe("UiZoomBox", () => {
  it("has no accessibility violations (axe), at the start and zoomed in", async () => {
    const w = box();
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
    await w.get("[data-testid=zoom-in]").trigger("click");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("the box is a focusable group named by the title, or by the default name without one", () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    expect(group.attributes("role")).toBe("group");
    expect(group.attributes("tabindex")).toBe("0");
    expect(document.getElementById(group.attributes("aria-labelledby") ?? "")?.textContent).toBe("Steps");
    cleanup();
    const bare = box({});
    expect(bare.get("[data-testid=zoom-box]").attributes("aria-label")).toBe("Diagram");
  });

  it("the buttons are named real buttons; zoom in and out step the level and stop at the limits", async () => {
    const w = box({ title: "Steps", max: 1.5625 });
    const zin = w.get("[data-testid=zoom-in]");
    const zout = w.get("[data-testid=zoom-out]");
    for (const button of [zin, zout, w.get("[data-testid=zoom-reset]")]) {
      expect(button.element.tagName).toBe("BUTTON");
      expect(button.attributes("type")).toBe("button");
    }
    expect(zin.attributes("aria-label")).toBe("Zoom in");
    expect(zout.attributes("aria-label")).toBe("Zoom out");
    expect(level(w)).toBe("100 %");
    expect(zout.attributes("aria-disabled")).toBe("true");
    await zin.trigger("click");
    expect(level(w)).toBe(`${String(Math.round(DIAGRAM_ZOOM_STEP * 100))} %`);
    await zin.trigger("click");
    await zin.trigger("click");
    expect(level(w)).toBe("156 %");
    expect(zin.attributes("aria-disabled")).toBe("true");
    expect(zout.attributes("aria-disabled")).toBe("false");
    await zout.trigger("click");
    expect(level(w)).toBe("125 %");
  });

  it("sets the scale variable on the box and marks the frame zoomed", async () => {
    const w = box();
    await w.get("[data-testid=zoom-in]").trigger("click");
    const element = w.get("[data-testid=zoom-box]").element as HTMLElement;
    expect(element.style.getPropertyValue("--ui-zoom-scale")).toBe(String(DIAGRAM_ZOOM_STEP));
    expect(w.get(".ui-zoom").attributes("data-zoomed")).toBe("true");
  });

  it("+ and = zoom in, - zooms out, 0 resets; the focus stays where it was", async () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    (group.element as HTMLElement).focus();
    await group.trigger("keydown", { key: "+" });
    await group.trigger("keydown", { key: "=" });
    expect(level(w)).toBe("156 %");
    await group.trigger("keydown", { key: "-" });
    expect(level(w)).toBe("125 %");
    await group.trigger("keydown", { key: "0" });
    expect(level(w)).toBe("100 %");
    expect(document.activeElement).toBe(group.element);
  });

  it("the keys also work on a button, and Reset zoom leaves the focus on that button", async () => {
    const w = box();
    const zin = w.get("[data-testid=zoom-in]");
    (zin.element as HTMLElement).focus();
    await zin.trigger("keydown", { key: "+" });
    expect(level(w)).toBe("125 %");
    await w.get("[data-testid=zoom-reset]").trigger("click");
    expect(level(w)).toBe("100 %");
    expect(document.activeElement).toBe(zin.element);
  });

  it("ignores the keys with Ctrl, Alt or Meta and inside a text field", async () => {
    const fields = () => [
      h("input", { "data-testid": "find" }),
      h("textarea", { "data-testid": "note" }),
      h("select", { "data-testid": "pick" }, [h("option", "one")]),
      h("div", { "data-testid": "rich", contenteditable: "true" }),
    ];
    const w = box({ title: "Steps" }, { slots: { default: picture, toolbar: fields } });
    const group = w.get("[data-testid=zoom-box]");
    await group.trigger("keydown", { key: "+", ctrlKey: true });
    await group.trigger("keydown", { key: "+", altKey: true });
    await group.trigger("keydown", { key: "+", metaKey: true });
    for (const id of ["find", "note", "pick", "rich"]) await w.get(`[data-testid=${id}]`).trigger("keydown", { key: "+" });
    expect(level(w)).toBe("100 %");
  });

  it("arrow keys pan the box only while zoomed and only on the box itself", async () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    const offsets = scrollable(group.element);
    await group.trigger("keydown", { key: "ArrowRight" });
    expect(offsets.left).toBe(0);
    await group.trigger("keydown", { key: "+" });
    await nextTick();
    offsets.left = 0;
    offsets.top = 0;
    await group.trigger("keydown", { key: "ArrowRight" });
    await group.trigger("keydown", { key: "ArrowDown" });
    expect(offsets).toEqual({ left: 60, top: 60 });
    await group.trigger("keydown", { key: "ArrowLeft" });
    await group.trigger("keydown", { key: "ArrowUp" });
    expect(offsets).toEqual({ left: 0, top: 0 });
    await w.get("[data-testid=zoom-in]").trigger("keydown", { key: "ArrowRight" });
    expect(offsets.left).toBe(0);
  });

  it("Ctrl + wheel zooms about the pointer; a plain wheel does not zoom", async () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    const offsets = scrollable(group.element);
    await group.trigger("wheel", { deltaY: -100, deltaMode: 0 });
    expect(level(w)).toBe("100 %");
    await group.trigger("wheel", { deltaY: -100, deltaMode: 0, ctrlKey: true, clientX: 100, clientY: 0 });
    await nextTick();
    const factor = wheelZoomFactor(-100, 0);
    expect(level(w)).toBe(`${String(Math.round(factor * 100))} %`);
    expect(offsets.left).toBeCloseTo(zoomScroll({ scroll: 0, point: 100, from: 1, to: factor }));
  });

  it("double click zooms in, a second double click resets", async () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    await group.trigger("dblclick");
    expect(level(w)).toBe("200 %");
    await group.trigger("dblclick");
    expect(level(w)).toBe("100 %");
  });

  it("a mouse drag pans while zoomed and the click after it does not reach the picture", async () => {
    let clicks = 0;
    const w = box({ title: "Steps" }, { slots: { default: () => h("svg", { role: "img", "aria-label": "x", onClick: () => (clicks += 1) }) } });
    const group = w.get("[data-testid=zoom-box]");
    const offsets = scrollable(group.element);
    await group.trigger("dblclick");
    await nextTick();
    offsets.left = 100;
    offsets.top = 100;
    await group.trigger("pointerdown", { pointerId: 1, pointerType: "mouse", button: 0, clientX: 50, clientY: 50 });
    await group.trigger("pointermove", { pointerId: 1, clientX: 30, clientY: 40 });
    expect(w.get(".ui-zoom").attributes("data-dragging")).toBe("true");
    expect(offsets).toEqual({ left: 120, top: 110 });
    await group.trigger("pointerup", { pointerId: 1 });
    await w.get("svg").trigger("click");
    expect(clicks).toBe(0);
    await w.get("svg").trigger("click");
    expect(clicks).toBe(1);
  });

  it("a drag that ended without a click does not swallow a later click", async () => {
    let clicks = 0;
    const w = box({ title: "Steps" }, { slots: { default: () => h("svg", { role: "img", "aria-label": "x", onClick: () => (clicks += 1) }) } });
    const group = w.get("[data-testid=zoom-box]");
    await group.trigger("dblclick");
    await group.trigger("pointerdown", { pointerId: 1, pointerType: "mouse", button: 0, clientX: 50, clientY: 50 });
    await group.trigger("pointermove", { pointerId: 1, clientX: 30, clientY: 40 });
    await group.trigger("pointercancel", { pointerId: 1 });
    await w.get("[data-testid=zoom-reset]").trigger("click");
    await group.trigger("pointerdown", { pointerId: 2, pointerType: "mouse", button: 0, clientX: 10, clientY: 10 });
    await group.trigger("pointerup", { pointerId: 2 });
    await w.get("svg").trigger("click");
    expect(clicks).toBe(1);
  });

  it("a two-finger pinch zooms by the change of distance", async () => {
    const w = box();
    const group = w.get("[data-testid=zoom-box]");
    await group.trigger("pointerdown", { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 0 });
    await group.trigger("pointerdown", { pointerId: 2, pointerType: "touch", clientX: 200, clientY: 0 });
    await group.trigger("pointermove", { pointerId: 2, clientX: 300, clientY: 0 });
    expect(level(w)).toBe("200 %");
    await group.trigger("pointerup", { pointerId: 2 });
    await group.trigger("pointermove", { pointerId: 1, clientX: 0, clientY: 0 });
    expect(level(w)).toBe("200 %");
  });

  it("prints unzoomed and comes back afterwards", async () => {
    const w = box();
    await w.get("[data-testid=zoom-in]").trigger("click");
    window.dispatchEvent(new Event("beforeprint"));
    await nextTick();
    expect(level(w)).toBe("100 %");
    window.dispatchEvent(new Event("afterprint"));
    await nextTick();
    expect(level(w)).toBe("125 %");
  });

  it("takes its texts from uiShellConfigKey", () => {
    const w = box(
      {},
      {
        global: {
          provide: {
            [uiShellConfigKey as symbol]: { text: { zoomLabel: "Схема", zoomIn: "Збільшити", zoomOut: "Зменшити", zoomReset: "Скинути масштаб", zoomLevel: "{n}%" } },
          },
        },
      },
    );
    expect(w.get("[data-testid=zoom-box]").attributes("aria-label")).toBe("Схема");
    expect(w.get("[data-testid=zoom-in]").attributes("aria-label")).toBe("Збільшити");
    expect(w.get("[data-testid=zoom-out]").attributes("aria-label")).toBe("Зменшити");
    expect(w.get("[data-testid=zoom-reset]").text()).toBe("Скинути масштаб");
    expect(level(w)).toBe("100%");
  });

  it("the CSS has 44 px buttons, no motion and a print rule", () => {
    const css = readFileSync(resolve(process.cwd(), "src/zoom/zoomBox.css"), "utf8");
    expect(css).toMatch(/\.ui-zoom__btn \{[^}]*min-height: 44px; min-width: 44px/);
    expect(css).not.toMatch(/transition:|animation:|scroll-behavior: smooth/);
    expect(css).toContain("@media print");
  });
});
