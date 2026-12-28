import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { nextTick } from "vue";

import { UiAvatar, UiSelectionBar } from "../src";
import { axeOptions, cleanup, mountAttached, setProps, vuetify } from "./helpers";

afterEach(cleanup);

const global = { plugins: [vuetify()] };
const base = { page: "none", count: 0, total: 42, pageSize: 10, matching: false };
const bar = (props: Record<string, unknown>, slots?: Record<string, string>) => mountAttached(UiSelectionBar, { props: { ...base, ...props }, slots, global });

function box(w: ReturnType<typeof bar>): HTMLInputElement {
  const el = w.find("input").element;
  if (!(el instanceof HTMLInputElement)) throw new Error("no checkbox");
  return el;
}

describe("UiSelectionBar", () => {
  it("shows the optional hint only while nothing is selected", () => {
    expect(bar({}).find(".ui-selbar__hint").exists()).toBe(false);
    expect(bar({ hint: "Select several" }).get(".ui-selbar__hint").text()).toBe("Select several");
    expect(bar({ hint: "Select several", page: "some", count: 2 }).find(".ui-selbar__hint").exists()).toBe(false);
  });


  it("moves the focus to the checkbox when Clear goes away with the selection", async () => {
    const w = bar({ page: "some", count: 2 });
    w.find<HTMLElement>(".ui-selbar__btn").element.focus();
    await setProps(w, { page: "none", count: 0 });
    await nextTick();
    expect(document.activeElement).toBe(box(w));
  });

  it("names the checkbox by its action, is indeterminate for some, and emits select / deselect", async () => {
    const none = bar({});
    expect(box(none).getAttribute("aria-label")).toBe("Select the rows on this page");
    await none.find("input").trigger("change");
    expect(none.emitted("selectPage")).toHaveLength(1);

    const some = bar({ page: "some", count: 3 });
    expect(box(some).indeterminate).toBe(true);
    expect(some.find(".ui-selbar__count").text()).toBe("3 selected");

    const all = bar({ page: "all", count: 10 });
    expect(box(all).checked).toBe(true);
    expect(box(all).getAttribute("aria-label")).toBe("Deselect the rows on this page");
    await all.find("input").trigger("change");
    expect(all.emitted("deselectPage")).toHaveLength(1);
  });

  it("offers all matching only for a full page with more rows, and Clear and actions only with a selection", async () => {
    const full = bar({ page: "all", count: 10 }, { default: "<button>Archive</button>" });
    const buttons = full.findAll(".ui-selbar__btn").map((b) => b.text());
    expect(buttons).toEqual(["Select all 42 matching", "Clear the selection"]);
    expect(full.text()).toContain("Archive");
    await full.findAll(".ui-selbar__btn")[0]?.trigger("click");
    expect(full.emitted("selectMatching")).toHaveLength(1);
    await full.findAll(".ui-selbar__btn")[1]?.trigger("click");
    expect(full.emitted("clear")).toHaveLength(1);

    expect(bar({ page: "all", count: 10, total: 10 }).findAll(".ui-selbar__btn")).toHaveLength(1);
    const empty = bar({}, { default: "<button>Archive</button>" });
    expect(empty.findAll(".ui-selbar__btn")).toHaveLength(0);
    expect(empty.text()).not.toContain("Archive");
  });

  it("says when all matching rows are selected, warns when that is stale, and is axe clean", async () => {
    const w = bar({ page: "all", count: 42, matching: true, stale: true });
    expect(w.find(".ui-selbar__count").text()).toBe("All 42 matching selected");
    expect(w.find(".ui-selbar__stale").text()).toContain("other filters");
    expect(w.findAll(".ui-selbar__btn").map((b) => b.text())).toEqual(["Clear the selection"]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps 44 px targets", () => {
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-selbar__box \{[^}]*min-width: 44px; min-height: 44px/u);
    expect(css).toMatch(/\.ui-selbar__btn \{ min-height: 44px/u);
  });
});

describe("UiAvatar", () => {
  const avatar = (props: Record<string, unknown>) => mountAttached(UiAvatar, { props: { label: "Alex Kim", initials: "AK", color: "#1d4ed8", ...props }, global });

  it("is one named image showing initials, or the picture, and falls back when it breaks", async () => {
    const plain = avatar({});
    expect(plain.attributes("role")).toBe("img");
    expect(plain.attributes("aria-label")).toBe("Alex Kim");
    expect(plain.text()).toBe("AK");

    const pic = avatar({ iconUrl: "/a.png" });
    expect(pic.find("img").attributes("alt")).toBe("");
    await pic.find("img").trigger("error");
    expect(pic.find("img").exists()).toBe(false);
    expect(pic.text()).toBe("AK");
  });

  it("names the badge too, and is axe clean", async () => {
    const w = avatar({ badge: "M0 0h24v24H0z", badgeLabel: "starred" });
    expect(w.attributes("aria-label")).toBe("Alex Kim, starred");
    expect(w.find("svg").attributes("aria-hidden")).toBe("true");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});
