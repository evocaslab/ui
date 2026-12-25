// UiPageBlock, UiPageReading, the main action of the page templates, and static/pages.css as the one source of their look.
import axe from "axe-core";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { h } from "vue";
import { afterEach, describe, expect, it } from "vitest";

import { UiPageBlock, UiPageDashboard, UiPageDetail, UiPageList, UiPageReading } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const css = (file: string): string => readFileSync(resolve(process.cwd(), file), "utf8");
const sections = [{ id: "look", label: "Look" }, { id: "roll", label: "Roll" }];
const text = { default: () => [h("p", "Intro"), h("h2", { id: "look" }, "Look"), h("h2", { id: "roll" }, "Roll")] };

describe("the main action", () => {
  it("is one primary button in the header that emits action", async () => {
    const page = mountAttached(UiPageDetail, { props: { title: "Job", status: "ready", action: { label: "Mark as ready", icon: "success" } } });
    const primary = page.findAll(".ui-action--primary");
    expect(primary).toHaveLength(1);
    await primary[0]?.trigger("click");
    expect(page.emitted("action")).toHaveLength(1);
  });

  it("is a link that emits navigate when it has an address, and leaves a Ctrl click to the browser", async () => {
    const action = { label: "Start", to: "/start" };
    const page = mountAttached(UiPageDashboard, { props: { title: "Home", status: "ready", action } });
    const link = page.get("a.ui-action--primary");
    expect(link.attributes("href")).toBe("/start");
    await link.trigger("click", { ctrlKey: true });
    expect(page.emitted("navigate")).toBeUndefined();
    await link.trigger("click");
    expect(page.emitted("navigate")).toEqual([[action]]);
  });

  it("moves into the empty state, and a failed page offers only the retry", async () => {
    const page = mountAttached(UiPageList, { props: { title: "Jobs", status: "empty", action: { label: "New job" } } });
    expect(page.findAll(".ui-action--primary")).toHaveLength(1);
    expect(page.get(".ui-page__state .ui-action--primary").text()).toBe("New job");
    await page.get(".ui-page__state .ui-action--primary").trigger("click");
    expect(page.emitted("action")).toHaveLength(1);
    const failed = mountAttached(UiPageList, { props: { title: "Jobs", status: "error", action: { label: "New job" } } });
    expect(failed.findAll(".ui-action--primary")).toHaveLength(1);
    expect(failed.get(".ui-action--primary").text()).toBe("Try again");
  });
});

it("stays in the header when the app draws the empty state itself", async () => {
  const page = mountAttached(UiPageDetail, { props: { title: "Job", status: "empty", action: { label: "New job" } }, slots: { empty: () => h("p", "Nothing here") } });
  await page.get(".ui-page__actions .ui-action--primary").trigger("click");
  expect(page.emitted("action")).toHaveLength(1);
});

describe("UiPageDashboard as a home page", () => {
  it("shows the highlight beside the header only when ready", () => {
    const page = mountAttached(UiPageDashboard, { props: { title: "Home", status: "ready", hero: true }, slots: { highlight: "Next pickup" } });
    expect(page.get(".ui-page__hero--split").text()).toContain("Next pickup");
    const loading = mountAttached(UiPageDashboard, { props: { title: "Home", status: "loading", hero: true }, slots: { highlight: "Next pickup" } });
    expect(loading.find(".ui-page__hero--split").exists()).toBe(false);
    expect(loading.text()).not.toContain("Next pickup");
  });
});

describe("UiPageBlock", () => {
  it("is a section labelled by its heading, with a more link", async () => {
    const more = { label: "All jobs", to: "/jobs" };
    const block = mountAttached(UiPageBlock, { props: { title: "Due today", description: "Three jobs", more }, slots: { default: "Rows" } });
    const heading = block.get("h2");
    expect(heading.text()).toBe("Due today");
    expect(block.get("section").attributes("aria-labelledby")).toBe(heading.attributes("id"));
    await block.get("a").trigger("click", { metaKey: true });
    expect(block.emitted("navigate")).toBeUndefined();
    await block.get("a").trigger("click");
    expect(block.emitted("navigate")).toEqual([[more]]);
    expect((await axe.run(block.element, axeOptions)).violations).toEqual([]);
  });

  it("takes two columns or the whole row", () => {
    const block = mountAttached(UiPageBlock, { props: { title: "Due today", span: 2 } });
    expect(block.classes()).toContain("ui-page__block--two");
    const row = mountAttached(UiPageBlock, { props: { title: "Due today", span: "row" } });
    expect(row.classes()).toContain("ui-page__block--row");
  });
});

describe("UiPageReading", () => {
  it("shows the text only when ready and passes axe", async () => {
    const page = mountAttached(UiPageReading, { props: { title: "Brakes", status: "ready", sections, next: { label: "Pads", to: "/pads" } }, slots: text });
    expect(page.get("article .ui-prose").text()).toContain("Intro");
    expect((await axe.run(page.element, axeOptions)).violations).toEqual([]);
    const loading = mountAttached(UiPageReading, { props: { title: "Brakes", status: "loading" }, slots: text });
    expect(loading.find("article").exists()).toBe(false);
    expect(loading.get("[role=status]").attributes("aria-busy")).toBe("true");
  });

  it("moves the focus to the heading a contents link names", async () => {
    const page = mountAttached(UiPageReading, { props: { title: "Brakes", status: "ready", sections }, slots: text });
    expect(page.get("nav.ui-page__toc").attributes("aria-label")).toBe("On this page: Brakes");
    await page.get('nav.ui-page__toc a[href="#roll"]').trigger("click");
    expect(document.activeElement?.id).toBe("roll");
    await page.get('details a[href="#look"]').trigger("click");
    expect(document.activeElement?.id).toBe("look");
  });

  it("emits navigate for previous and next, and leaves out what is not given", async () => {
    const next = { label: "Pads", to: "/pads" };
    const page = mountAttached(UiPageReading, { props: { title: "Brakes", status: "ready", next }, slots: text });
    expect(page.find('[rel="prev"]').exists()).toBe(false);
    expect(page.find(".ui-page__toc").exists()).toBe(false);
    await page.get('[rel="next"]').trigger("click");
    expect(page.emitted("navigate")).toEqual([[next]]);
  });
});

describe("static/pages.css and site.css", () => {
  const flat = (part: string): string => part.replace(/\/\*[\s\S]*?\*\//gu, "").replace(/\s+/gu, " ").trim();
  const region = (name: string): string => {
    const [, body = ""] = new RegExp(`/\\* BEGIN ${name}[^]*?\\*/([^]*?)/\\* END ${name} \\*/`, "u").exec(css("src/static/site.css")) ?? [];
    return body;
  };

  it.each([
    ["actions", "src/actions.css"],
    ["skeleton", "src/lists/lists.css"],
  ])("carries the %s rules exactly as %s has them", (name, source) => {
    const own = flat(css(source));
    const rules = region(name).split(/\n(?=[.a@])/u).map(flat).filter((rule) => rule !== "");
    expect(rules.length).toBeGreaterThan(5);
    for (const rule of rules) expect(own).toContain(rule);
  });

  it("is what the Vue templates import", () => {
    const vue = css("src/pages/pages.css");
    expect(vue).toContain('@import "../static/pages.css";');
    // A second copy of the base button or bone rules would win over the variants when it loads last.
    expect(vue).not.toMatch(/@import[^;]*site\.css/u);
    expect(css("src/static/pages.css")).not.toMatch(/^(a)?\.ui-(action|list__)/mu);
  });

  it.each(["static-home", "static-reading"])("%s.html uses only classes the static files define", (page) => {
    const html = css(`demo/${page}.html`);
    const styles = css("src/static/pages.css") + css("src/static/site.css") + css("src/static/parts.css");
    const used = new Set([...html.matchAll(/class="([^"]+)"/gu)].flatMap((match) => (match[1] ?? "").split(" ")));
    for (const name of used) expect(styles, name).toContain(`.${name}`);
    expect(html).not.toMatch(/<script|style="/u);
  });
});
