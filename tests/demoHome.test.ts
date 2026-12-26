// The demo's home page at /: one card per registry page, search and an empty state.
// The registry is cut to its first three real pages: the page renders one card (and one drawer link) per entry from
// one v-for, so three show every template, and mounting all of them plus axe took over 5 s on a loaded machine
// (B-261126-demo-routes-home-timeout-flaky). That every page is listed is the data test in demoRoutes.test.ts
// (`filterPages(pages, "")` returns them all).
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { createMemoryHistory } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import type * as Registry from "../demo/registry";
import { pages } from "../demo/registry";
import { filterGuides, filterPages } from "../demo/search";
import { guides } from "../demo/site";
import App from "../demo/src/App.vue";
import { createDemoRouter } from "../demo/src/router";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

vi.mock(import("../demo/registry"), async (importOriginal) => {
  const actual: typeof Registry = await importOriginal();
  return { ...actual, pages: actual.pages.slice(0, 3) };
});

async function openHome() {
  const router = createDemoRouter(createMemoryHistory());
  await router.push("/");
  await router.isReady();
  const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
  await flushPromises();
  return { router, wrapper };
}

describe("demo home page", () => {
  it("shows the home page at / with a card for every page, and does not redirect", async () => {
    const { router, wrapper } = await openHome();
    expect(pages).toHaveLength(3);
    expect(router.currentRoute.value.path).toBe("/");
    expect(wrapper.get("h1").text()).toBe("@evocaslab/ui");
    expect(wrapper.findAll("ul[data-testid=pages] > li")).toHaveLength(pages.length);
    expect(wrapper.get("main p[role=status]").text()).toBe(`${pages.length} of ${pages.length} pages`);
    expect(wrapper.findAll("nav a").length).toBeGreaterThanOrEqual(pages.length);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("filters the cards and shows an empty state", async () => {
    const { wrapper } = await openHome();
    const search = wrapper.get("main input[type=search]");
    await search.setValue("accordion");
    expect(wrapper.findAll("ul[data-testid=pages] > li").length).toBeGreaterThan(0);
    expect(wrapper.findAll("ul[data-testid=pages] > li").length).toBeLessThan(pages.length);
    await search.setValue("zzz-no-such-thing");
    expect(wrapper.find("ul[data-testid=pages]").exists()).toBe(false);
    expect(wrapper.text()).toContain("No page matches");
  });

  it("finds a page by a prop or event name of its components", async () => {
    expect(filterPages(pages, "headingLevel").map((page) => page.slug)).toContain("collapsible");
    expect(filterPages(pages, "update:modelValue").length).toBeGreaterThan(0);
    const { wrapper } = await openHome();
    await wrapper.get("main input[type=search]").setValue("headinglevel");
    const cards = wrapper.findAll("ul[data-testid=pages] > li a");
    expect(cards.map((card) => card.attributes("href"))).toContain("/collapsible");
  });

  it("lists a matching guide beside the pages, and no guide for an empty query", async () => {
    expect(filterGuides(guides, "")).toEqual([]);
    const { wrapper } = await openHome();
    expect(wrapper.find("ul[aria-label=Guides]").exists()).toBe(false);
    await wrapper.get("main input[type=search]").setValue("install");
    expect(wrapper.get("ul[aria-label=Guides] a").attributes("href")).toBe("/getting-started");
    expect(wrapper.get("main p[role=status]").text()).toContain("1 guide");
    expect(wrapper.text()).not.toContain("No page matches");
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });
});
