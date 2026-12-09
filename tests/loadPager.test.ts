import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";

import { UiListPager, UiLoadSection } from "../src";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

const global = { plugins: [vuetify()] };
const section = (props: Record<string, unknown>) =>
  mountAttached(UiLoadSection, { props: { pending: false, label: "Load tiles", ...props }, slots: { default: "<p>content</p>" }, global });

describe("UiLoadSection testid and icon", () => {
  it("suffixes the testid on the placeholder and on the error box, and shows the icon slot", () => {
    expect(section({ pending: true, testid: "tiles" }).attributes("data-testid")).toBe("tiles-skeleton");
    const failed = mountAttached(UiLoadSection, {
      props: { pending: false, label: "Load tiles", error: "No answer", testid: "tiles" },
      slots: { icon: "<i data-test=icon>!</i>" },
      global,
    });
    expect(failed.attributes("data-testid")).toBe("tiles-error");
    expect(failed.find("[data-test=icon]").exists()).toBe(true);
  });

  it("keeps a data-testid attribute when no testid is given", () => {
    expect(mountAttached(UiLoadSection, { props: { pending: true, label: "L" }, attrs: { "data-testid": "mine" }, global }).attributes("data-testid")).toBe("mine");
  });
});

describe("UiLoadSection", () => {
  it("shows the placeholder while pending, busy and announced", async () => {
    const w = section({ pending: true });
    expect(w.attributes("aria-busy")).toBe("true");
    expect(w.find("[role=status]").text()).toBe("Loading: Load tiles");
    expect(w.text()).not.toContain("content");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("shows an error with Retry, which wins over pending", async () => {
    const w = section({ pending: true, error: "No answer" });
    expect(w.find("[role=alert]").text()).toContain("No answer");
    await w.find("button").trigger("click");
    expect(w.emitted("retry")).toHaveLength(1);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("shows the content when loaded, and keeps 44 px and reduced motion in the CSS", () => {
    expect(section({}).text()).toBe("content");
    const css = readFileSync(resolve(process.cwd(), "src/shell/shell.css"), "utf8");
    expect(css).toMatch(/\.ui-load__retry \{ min-height: 44px/u);
    expect(css).toMatch(/prefers-reduced-motion: reduce\) \{\s*\.ui-load__hint \{ animation: none/u);
  });
});

describe("UiListPager", () => {
  const pager = (props: Record<string, unknown>) =>
    mountAttached(UiListPager, { props: { total: 95, sizes: [10, 25, 50], page: 1, size: 10, ...props }, global });

  it("shows the count, page x of y and moves between pages", async () => {
    const w = pager({});
    expect(w.find(".ui-pager__rows").text()).toBe("95 rows");
    expect(w.find(".ui-pager__page").text()).toBe("Page 1 of 10");
    const [prev, next] = w.findAll(".ui-pager__btn");
    expect(prev?.attributes("disabled")).toBeDefined();
    await next?.trigger("click");
    expect(w.emitted("update:page")?.[0]).toEqual([2]);
  });

  it("disables next on the last page, changes the size, and hides what is not needed", async () => {
    const last = pager({ page: 10 });
    expect(last.findAll(".ui-pager__btn")[1]?.attributes("disabled")).toBeDefined();
    const sel = last.find("select");
    await sel.setValue("25");
    expect(last.emitted("update:size")?.[0]).toEqual([25]);

    const small = pager({ total: 8 });
    expect(small.find("nav").exists()).toBe(false);
    expect(small.find("select").exists()).toBe(false);
  });

  it("is axe clean and disables everything when disabled", async () => {
    const w = pager({ disabled: true });
    expect(w.findAll("button").every((b) => b.attributes("disabled") !== undefined)).toBe(true);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

describe("0.23 additions", () => {
  it("UiListPager shows numbered pages with gaps, marks the current one and jumps", async () => {
    const w = mountAttached(UiListPager, { props: { total: 200, sizes: [10], page: 10, size: 10 }, global });
    const nums = w.findAll(".ui-pager__num").map((b) => b.text());
    expect(nums[0]).toBe("1");
    expect(nums.at(-1)).toBe("20");
    expect(w.findAll(".ui-pager__gap")).toHaveLength(2);
    expect(w.find("[aria-current=page]").text()).toBe("10");
    await w.findAll(".ui-pager__num")[0]?.trigger("click");
    expect(w.emitted("update:page")?.[0]).toEqual([1]);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("UiListPager replaces the size select with a slot", () => {
    const w = mountAttached(UiListPager, { props: { total: 95, sizes: [10, 25], page: 1, size: 10 }, slots: { size: "<b class='mine'>x</b>" }, global });
    expect(w.find(".mine").exists()).toBe(true);
    expect(w.find("select").exists()).toBe(false);
  });

  it("UiLoadSection takes an Error and shows the error and hint slots", () => {
    const w = mountAttached(UiLoadSection, {
      props: { pending: false, label: "x", error: new Error("Boom") },
      slots: { hint: "<small class='hint'>check the network</small>" },
      global,
    });
    expect(w.find("[role=alert]").text()).toContain("Boom");
    expect(w.find(".hint").exists()).toBe(true);
    const custom = mountAttached(UiLoadSection, { props: { pending: false, label: "x", error: "bad" }, slots: { error: "<i class='mine'>custom</i>" }, global });
    expect(custom.find(".mine").exists()).toBe(true);
  });
});

describe("0.24 additions", () => {
  it("UiLoadSection passes attrs to the placeholder and the error box; the pager says 1 row", () => {
    const pending = mountAttached(UiLoadSection, { props: { pending: true, label: "x" }, attrs: { "data-testid": "tiles" }, global });
    expect(pending.attributes("data-testid")).toBe("tiles");
    const failed = mountAttached(UiLoadSection, { props: { pending: false, label: "x", error: "bad" }, attrs: { "data-testid": "tiles-error" }, global });
    expect(failed.attributes("data-testid")).toBe("tiles-error");
    const one = mountAttached(UiListPager, { props: { total: 1, sizes: [10], page: 1, size: 10 }, global });
    expect(one.find(".ui-pager__rows").text()).toBe("1 row");
  });
});
