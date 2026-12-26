import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, onMounted, ref } from "vue";

import { UiListPager, uiShellConfigKey, UiLoadSection } from "../src";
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

describe("UiLoadSection retry", () => {
  it("moves the focus with the state: the placeholder, then the content", async () => {
    const w = section({ error: "No answer" });
    const retry = w.element.parentElement?.querySelector<HTMLElement>(".ui-load__retry");
    retry?.focus();
    await w.setProps({ error: "", pending: true });
    await flushPromises();
    expect(document.activeElement?.classList.contains("ui-load")).toBe(true);
    await w.setProps({ pending: false });
    await flushPromises();
    expect(document.activeElement?.textContent).toBe("content");
  });

  it("leaves the focus alone when it is elsewhere", async () => {
    const field = document.createElement("input");
    document.body.append(field);
    const w = section({ error: "No answer" });
    field.focus();
    await w.setProps({ error: "", pending: true });
    await flushPromises();
    expect(document.activeElement).toBe(field);
  });

  it("says a retry is running while the old error stays, and ignores presses", async () => {
    const w = section({ error: "No answer", pending: true });
    const retry = w.find(".ui-load__retry");
    expect(retry.attributes("aria-disabled")).toBe("true");
    expect(retry.text()).not.toBe("Try again");
    await retry.trigger("click");
    expect(w.emitted("retry")).toBeUndefined();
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

  it("hands the focus to the current page's number when Next reaches the last page", async () => {
    const w = pager({ page: 9 });
    const next = w.findAll(".ui-pager__btn")[1]?.element as HTMLButtonElement; // reason: the selector names the element
    next.focus();
    next.click();
    await w.setProps({ page: 10 });
    await flushPromises();
    expect(next.disabled).toBe(true);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Page 10");
  });

  it("gives the focus back after it was disabled for a load", async () => {
    const w = pager({ page: 2 });
    const next = w.findAll(".ui-pager__btn")[1]?.element as HTMLButtonElement; // reason: the selector names the element
    next.focus();
    await w.setProps({ disabled: true });
    // A browser drops the focus of a button that becomes disabled; jsdom does not.
    next.blur();
    await w.setProps({ disabled: false });
    await flushPromises();
    expect(document.activeElement).toBe(next);
  });

  it("is axe clean and disables everything when disabled", async () => {
    const w = pager({ disabled: true });
    expect(w.findAll("button").every((b) => b.attributes("disabled") !== undefined)).toBe(true);
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });
});

// A list over a cursor API: each answer has rows and the cursor of the next page, or none. The list keeps both.
const PAGES: Record<string, { rows: string[]; next?: string }> = {
  "": { rows: ["a", "b"], next: "c2" },
  c2: { rows: ["c", "d"], next: "c3" },
  c3: { rows: ["e"] },
};
const CursorList = defineComponent({
  setup() {
    const rows = ref<string[]>([]);
    const next = ref<string | undefined>("");
    const loading = ref(false);
    const load = async (): Promise<void> => {
      loading.value = true;
      await Promise.resolve();
      const answer = PAGES[next.value ?? ""];
      rows.value = [...rows.value, ...(answer?.rows ?? [])];
      next.value = answer?.next;
      loading.value = false;
    };
    onMounted(load);
    return () =>
      h("div", [
        h("ul", rows.value.map((row) => h("li", { key: row }, row))),
        h(UiListPager, { mode: "more", shown: rows.value.length, hasMore: next.value !== undefined, loading: loading.value, onLoadMore: load }),
      ]);
  },
});

describe("UiListPager load more mode", () => {
  const more = (props: Record<string, unknown>, extra: Record<string, unknown> = {}) =>
    mountAttached(UiListPager, { props: { mode: "more", shown: 20, hasMore: true, ...props }, global, ...extra });
  // `mountAttached` takes any component, so its `setProps` knows none of this one's props.
  const set = (w: ReturnType<typeof more>, values: Record<string, unknown>): Promise<void> => w.setProps(values);

  it("pages a cursor list to the end with the button, the count following", async () => {
    const w = mountAttached(CursorList, { global });
    await flushPromises();
    expect(w.findAll("li")).toHaveLength(2);
    expect(w.find(".ui-pager__rows").text()).toBe("2 rows shown");
    expect(w.find(".ui-pager__rows").attributes("aria-live")).toBe("polite");
    await w.find("button").trigger("click");
    await flushPromises();
    expect(w.findAll("li")).toHaveLength(4);
    await w.find("button").trigger("click");
    await flushPromises();
    expect(w.findAll("li")).toHaveLength(5);
    expect(w.find(".ui-pager__rows").text()).toBe("5 rows shown");
    expect(w.find("button").exists()).toBe(false);
  });

  it("has no page numbers, total or size select, and is a plain button in the tab order", async () => {
    const w = more({});
    expect(w.find("nav").exists()).toBe(false);
    expect(w.find("select").exists()).toBe(false);
    const button = w.find("button");
    expect(button.text()).toBe("Load more");
    expect(button.attributes("type")).toBe("button");
    expect(button.attributes("tabindex")).toBeUndefined();
    expect(w.find(".ui-pager__rows").attributes("tabindex")).toBe("-1");
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
  });

  it("keeps the button focusable while loading, says so and ignores presses", async () => {
    const w = more({ loading: true });
    const button = w.find("button");
    (button.element as HTMLButtonElement).focus();
    expect(button.text()).toBe("Loading");
    expect(button.attributes("aria-disabled")).toBe("true");
    expect(button.attributes("disabled")).toBeUndefined();
    await button.trigger("click");
    expect(w.emitted("loadMore")).toBeUndefined();
    expect((await axe.run(w.element as HTMLElement, axeOptions)).violations).toEqual([]);
    await set(w, { loading: false, shown: 40 });
    expect(document.activeElement).toBe(button.element);
    await button.trigger("click");
    expect(w.emitted("loadMore")).toHaveLength(1);
  });

  it("moves focus to the count when the focused button goes away, and leaves other focus alone", async () => {
    const w = more({});
    (w.find("button").element as HTMLButtonElement).focus();
    await set(w, { hasMore: false, shown: 25 });
    await flushPromises();
    expect(document.activeElement).toBe(w.find(".ui-pager__rows").element);

    const outside = document.body.appendChild(document.createElement("input"));
    const other = more({});
    outside.focus();
    await set(other, { hasMore: false });
    await flushPromises();
    expect(document.activeElement).toBe(outside);
  });

  it("disables the button, counts one row and takes translated texts", () => {
    expect(more({ disabled: true }).find("button").attributes("disabled")).toBeDefined();
    expect(more({ shown: 1 }).find(".ui-pager__rows").text()).toBe("1 row shown");
    const uk = more({ shown: 3 }, { global: { ...global, provide: { [uiShellConfigKey as symbol]: { text: { pagerLoadMore: "Ще", pagerShown: "Показано: {n}" } } } } });
    expect(uk.find("button").text()).toBe("Ще");
    expect(uk.find(".ui-pager__rows").text()).toBe("Показано: 3");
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
