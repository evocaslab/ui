import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiQuadrantBoard } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const quadrants = [
  { key: "do", title: "Do now", hint: "Urgent" },
  { key: "plan", title: "Plan" },
];
const items = [
  { id: 1, title: "Fix bug", quadrant: "do", done: true },
  { id: 2, title: "Ship it", quadrant: "do" },
  { id: 3, title: "Write plan", quadrant: "plan" },
];
const mount = (props: Record<string, unknown> = {}) =>
  mountAttached(UiQuadrantBoard, { props: { items, quadrants, ...props }, global: { plugins: [vuetify()] } });

describe("UiQuadrantBoard", () => {
  it("shows labelled groups with counts, empty text and is axe clean", async () => {
    const w = mount({ items: items.slice(0, 2) });
    const groups = w.findAll("[role=group][aria-labelledby]");
    expect(groups).toHaveLength(2);
    expect(groups[0]?.text()).toContain("2 tasks");
    expect(groups[1]?.text()).toContain("0 tasks");
    expect(groups[1]?.text()).toContain("All clear here.");
    const labelId = groups[0]?.attributes("aria-labelledby") ?? "";
    expect(w.element.querySelector(`[id="${labelId}"]`)?.textContent).toBe("Do now");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("moves with a keyboard-reachable button and emits move", async () => {
    const w = mount();
    const btn = w.find('[data-quadrant="do"] .ui-quad__move');
    expect(btn.element.tagName).toBe("BUTTON");
    expect(btn.text()).toBe("Move to Plan");
    await btn.trigger("click");
    expect(w.emitted("move")?.[0]).toEqual([{ id: 1, from: "do", to: "plan" }]);
  });

  it("emits toggle-done and add", async () => {
    const w = mount();
    await w.find('[data-quadrant="do"] li:nth-child(2) input').setValue(true);
    expect(w.emitted("toggle-done")?.[0]).toEqual([{ id: 2, done: true }]);
    await w.find('[data-quadrant="plan"] .ui-quad__add').trigger("click");
    expect(w.emitted("add")?.[0]).toEqual(["plan"]);
  });

  it("with add-title, Enter emits create with the trimmed title and focus returns to the add button", async () => {
    const w = mount({ addTitle: true });
    await w.find('[data-quadrant-add="plan"]').trigger("click");
    await flushPromises();
    const field = w.find('[data-quadrant="plan"] [data-quadrant-new]');
    expect(document.activeElement).toBe(field.element);
    expect(field.attributes("aria-label")).toBe("New task in Plan");
    expect(w.emitted("add")).toBeUndefined();
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await field.trigger("keydown", { key: "Enter" });
    expect(w.emitted("create")).toBeUndefined();
    await field.setValue("  Book the venue ");
    await field.trigger("keydown", { key: "Enter" });
    await flushPromises();
    expect(w.emitted("create")?.[0]).toEqual([{ quadrant: "plan", title: "Book the venue" }]);
    expect(w.find("[data-quadrant-new]").exists()).toBe(false);
    expect(document.activeElement).toBe(w.find('[data-quadrant-add="plan"]').element);
  });

  it("with add-title, Escape cancels without emitting and focus returns to the add button", async () => {
    const w = mount({ addTitle: true });
    await w.find('[data-quadrant-add="do"]').trigger("click");
    await flushPromises();
    const field = w.find("[data-quadrant-new]");
    await field.setValue("Never mind");
    await field.trigger("keydown", { key: "Escape" });
    await flushPromises();
    expect(w.emitted("create")).toBeUndefined();
    expect(w.find("[data-quadrant-new]").exists()).toBe(false);
    expect(document.activeElement).toBe(w.find('[data-quadrant-add="do"]').element);
  });

  it("emits move when an item is dropped on another quadrant, not on its own", async () => {
    const w = mount();
    await w.find('[data-quadrant="do"] li').trigger("dragstart");
    await w.find('[data-quadrant="do"]').trigger("drop");
    expect(w.emitted("move")).toBeUndefined();
    await w.find('[data-quadrant="do"] li').trigger("dragstart");
    await w.find('[data-quadrant="plan"]').trigger("drop");
    expect(w.emitted("move")?.[0]).toEqual([{ id: 1, from: "do", to: "plan" }]);
  });

  it("shows the first not-done item of the first quadrant as the focus line", () => {
    const w = mount({ focus: true });
    expect(w.find('[data-testid="quadrant-focus"]').text().replace(/\s+/g, " ")).toBe("Do this first: Ship it");
    expect(mount().find('[data-testid="quadrant-focus"]').exists()).toBe(false);
  });
});
