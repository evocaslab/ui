// The demo's routes and navigation: home page with search, drawer filter, previous/next, not-found.
import { flushPromises } from "@vue/test-utils";
import { createMemoryHistory } from "vue-router";
import { describe, expect, it } from "vitest";

import { pages } from "../demo/registry";
import { filterPages, neighbours } from "../demo/search";
import App from "../demo/src/App.vue";
import { createDemoRouter } from "../demo/src/router";
import { mountAttached, vuetify } from "./helpers";

async function open(path: string) {
  const router = createDemoRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
  await flushPromises();
  return { router, wrapper };
}

describe("filterPages and neighbours", () => {
  it("matches title, slug, summary and export names, every word, any case", () => {
    expect(filterPages(pages, "")).toHaveLength(pages.length);
    expect(filterPages(pages, "  ")).toHaveLength(pages.length);
    expect(filterPages(pages, "UICOLLAPSIBLE").map((page) => page.slug)).toContain("collapsible");
    expect(filterPages(pages, "disclosure section").map((page) => page.slug)).toContain("collapsible");
    expect(filterPages(pages, "useDisclosure").length).toBeGreaterThan(0);
    expect(filterPages(pages, "zzz-no-such-thing")).toEqual([]);
  });

  it("finds the previous and next page in registry order", () => {
    const first = pages[0];
    const last = pages[pages.length - 1];
    expect(first && neighbours(pages, first.slug)).toEqual({ previous: undefined, next: pages[1] });
    expect(last && neighbours(pages, last.slug)).toEqual({ previous: pages[pages.length - 2], next: undefined });
    expect(neighbours(pages, "nope")).toEqual({ previous: undefined, next: undefined });
  });
});

describe("demo routes", () => {
  // The home page at / (cards, search, empty state, axe) is in demoHome.test.ts, on a three-page registry.

  it("keeps #/<slug> deep links, with previous and next links at the bottom", async () => {
    const { router, wrapper } = await open("/accordion");
    expect(router.currentRoute.value.meta.title).toBe("UiAccordion");
    const nav = wrapper.get("nav[aria-label='More pages']");
    const hrefs = nav.findAll("a").map((link) => link.attributes("href"));
    expect(hrefs).toEqual([`/${pages[0]?.slug}`, "/", `/${pages[2]?.slug}`]);
  });

  it("has no previous link on the first page and no next link on the last", async () => {
    const first = await open(`/${pages[0]?.slug}`);
    expect(first.wrapper.get("nav[aria-label='More pages']").findAll("a")).toHaveLength(2);
    const last = await open(`/${pages[pages.length - 1]?.slug}`);
    expect(last.wrapper.get("nav[aria-label='More pages']").findAll("a")).toHaveLength(2);
  });

  it("shows Page not found with a link home for an unknown path", async () => {
    const { wrapper, router } = await open("/no/such/page");
    expect(router.currentRoute.value.meta.title).toBe("Page not found");
    expect(wrapper.get("h1").text()).toBe("Page not found");
    expect(wrapper.get("main a[href='/']").text()).toContain("All components");
  });

  it("filters the drawer list and always offers the way home in the app bar", async () => {
    const { wrapper } = await open("/accordion");
    expect(wrapper.get("header a[href='/']").text()).toBe("Components");
    const drawer = wrapper.get("nav");
    expect(drawer.findAll("a[href='/accordion'][aria-current]").length).toBe(1);
    await drawer.get("input[type=search]").setValue("zzz-no-such-thing");
    expect(drawer.text()).toContain("No match");
  });
});
