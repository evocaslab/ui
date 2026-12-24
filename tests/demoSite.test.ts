// The docs site around the pages: the GitHub link and theme switch in the header, the getting-started guide, copyable
// samples, source and edit links, section deep links with scrolling, the `/` shortcut and the skip link.
import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { createMemoryHistory } from "vue-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { inline, versions } from "../demo/changelog";
import { pages } from "../demo/registry";
import { CHANGELOG_URL, features, guides, REPO_URL, registryLine, sourceUrl } from "../demo/site";
import App from "../demo/src/App.vue";
import { createDemoRouter, scrollTarget } from "../demo/src/router";
import { whyBlocks, whyOf } from "../demo/why";
import { axeOptions, cleanup, mountAttached, vuetify } from "./helpers";

// The page renders every version, so the test gives it two of its own: its time does not grow with the releases.
vi.mock("../demo/changelog", async (importOriginal) => {
  const { parseChangelog } = await import("@evocaslab/ui");
  return {
    ...(await importOriginal<object>()),
    versions: parseChangelog(`## [Unreleased]

### Added

- A \`code\` piece and a <script> that stays text.

## [1.0.0] - 2026-01-01

### Fixed

- A __bold__ fix, see [docs](https://example.com/docs).
`),
  };
});

async function open(path: string) {
  const router = createDemoRouter(createMemoryHistory());
  await router.push(path);
  await router.isReady();
  const wrapper = mountAttached(App, { global: { plugins: [router, vuetify()] } });
  await flushPromises();
  return { router, wrapper };
}

afterEach(() => {
  cleanup();
  Reflect.deleteProperty(navigator, "clipboard");
});

describe("site links and routes", () => {
  it("builds GitHub file links and finds a page's line in the registry source", () => {
    expect(sourceUrl("src/UiCollapsible.vue")).toBe(`${REPO_URL}/blob/main/src/UiCollapsible.vue`);
    expect(CHANGELOG_URL).toBe(`${REPO_URL}/blob/main/CHANGELOG.md`);
    const source = 'export const pages = [\n  {\n    slug: "a",\n  },\n  {\n    slug: "ab",\n  },\n];';
    expect(registryLine(source, "ab")).toBe(6);
    expect(registryLine(source, "a")).toBe(3);
    expect(registryLine(source, "nope")).toBeUndefined();
  });

  it("keeps guide slugs apart from component slugs", () => {
    const slugs = new Set(pages.map((page) => page.slug));
    for (const guide of guides) expect(slugs.has(guide.slug)).toBe(false);
  });

  it("restores the position on back and forward, scrolls to a section hash, else starts at the top", () => {
    expect(scrollTarget("#keyboard", { left: 0, top: 640 })).toEqual({ left: 0, top: 640 });
    expect(scrollTarget("#keyboard", null)).toEqual({ el: "#keyboard" });
    expect(scrollTarget("", null)).toEqual({ top: 0 });
  });
});

describe("docs site shell", () => {
  it("links the repository from the header with a name that says it opens a new tab", async () => {
    const { wrapper } = await open("/collapsible");
    const github = wrapper.get(`header a[href='${REPO_URL}']`);
    expect(github.attributes("aria-label")).toBe("evocaslab/ui on GitHub (opens in a new tab)");
    expect(github.attributes("target")).toBe("_blank");
    expect(github.attributes("rel")).toBe("noopener noreferrer");
    // The icon-only link names itself in a tooltip that opens on focus too (UiTooltip, not a native title).
    const tip = github.attributes("aria-describedby") ?? "";
    expect(wrapper.find(`header [id='${tip}']`).text()).toBe("evocaslab/ui on GitHub");
    expect(wrapper.find("nav a[href='/changelog']").exists()).toBe(true);
  });

  it("shows the changelog inside the site, an id per version, entries' code as code", async () => {
    const { router, wrapper } = await open("/changelog#unreleased");
    expect(router.currentRoute.value.meta.title).toBe("Changelog");
    expect(wrapper.get("main h1").text()).toBe("Changelog");
    expect(wrapper.get("main h2#unreleased").text()).toBe("Unreleased");
    const released = versions.find((version) => !version.unreleased);
    expect(released).toBeDefined();
    if (released === undefined) return;
    expect(wrapper.get(`main [id='${released.version}']`).text()).toContain(released.version);
    expect(wrapper.find("main li code").exists()).toBe(true);
    expect(wrapper.find("main script").exists()).toBe(false);
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });

  it("splits an entry's inline Markdown into code, bold and links, keeping the rest as text", () => {
    expect(inline("Use `a__b__c` and __Migration__, see [docs](https://example.com/x) or [bad](javascript:x).")).toEqual([
      { kind: "text", text: "Use " },
      { kind: "code", text: "a__b__c" },
      { kind: "text", text: " and " },
      { kind: "strong", text: "Migration" },
      { kind: "text", text: ", see " },
      { kind: "link", text: "docs", href: "https://example.com/x" },
      { kind: "text", text: " or [bad](javascript:x)." },
    ]);
  });

  it("switches the theme with the library's switch and remembers it", async () => {
    const { wrapper } = await open("/collapsible");
    await wrapper.get("header button[aria-haspopup=menu]").trigger("click");
    const dark = wrapper.findAll("header [role=menuitemradio]").find((item) => item.text().includes("Dark"));
    await dark?.trigger("click");
    await flushPromises();
    expect(localStorage.getItem("ui-demo.theme.v1")).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(wrapper.find(".v-theme--dark").exists()).toBe(true);
    localStorage.removeItem("ui-demo.theme.v1");
  });

  it("opens the getting-started guide at its own URL, with the install line of this build", async () => {
    const { router, wrapper } = await open("/getting-started");
    expect(router.currentRoute.value.meta.title).toBe("Getting started");
    expect(wrapper.get("main h1").text()).toBe("Getting started");
    expect(wrapper.get("main pre").text()).toBe("pnpm add github:evocaslab/ui#v0.0.0-test");
    expect(wrapper.find("nav a[href='/getting-started'][aria-current=page]").exists()).toBe(true);
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });

  it("copies an example's source with a named copy button", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const { wrapper } = await open("/collapsible");
    const snippet = wrapper.get("main pre");
    const copy = wrapper.get("main button[aria-label='Copy CollapsibleExample.vue source']");
    await copy.trigger("click");
    expect(writeText).toHaveBeenCalledWith(snippet.element.textContent);
    await vi.waitFor(() => expect(wrapper.get("main .code-block [role=status]").text()).toBe("Copied"));
  });

  it("links the example and component sources and the page's registry entry on GitHub", async () => {
    const { wrapper } = await open("/collapsible");
    const hrefs = wrapper.findAll("main a[target=_blank]").map((link) => link.attributes("href"));
    expect(hrefs).toContain(sourceUrl("demo/examples/CollapsibleExample.vue"));
    expect(hrefs).toContain(sourceUrl("src/UiCollapsible.vue"));
    expect(hrefs.some((href) => /\/demo\/registry\.ts#L\d+$/u.test(href ?? ""))).toBe(true);
    for (const id of ["example-1", "api", "keyboard", "accessibility"]) expect(wrapper.find(`main #${id}`).exists()).toBe(true);
  });

  it("gives each section heading a named link to itself", async () => {
    const { router, wrapper } = await open("/collapsible");
    const sections = { "example-1": "Live example 1", api: "Props, events and slots", keyboard: "Keyboard", accessibility: "Accessibility" };
    for (const [id, label] of Object.entries(sections)) {
      const link = wrapper.get(`main h2#${id} a`);
      expect(link.attributes("aria-label")).toBe(`Link to ${label}`);
      expect(link.attributes("href")).toBe(`/collapsible#${id}`);
    }
    await wrapper.get("main h2#keyboard a").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.fullPath).toBe("/collapsible#keyboard");
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });

  it.each([
    ["theme", "UiThemeSwitch"],
    ["form-dialogs", "UiAboutPanel"],
    ["copy-time", "UiCopyButton"],
    ["locale", "UiLanguageSwitch"],
    ["chart-frame", "UiChartFrame"],
  ])("shows the rationale record on /%s as the Why of %s", async (slug, name) => {
    const { wrapper } = await open(`/${slug}`);
    const why = whyOf(name);
    expect(why).toBeDefined();
    if (why === undefined) return;
    const section = wrapper.get(`main [data-catalog='${name}'] .why`);
    expect(section.get("h4").text()).toBe("Why");
    // Every block of the record, as docs/components.md prints it, with the code marks turned into elements.
    const plain = (text: string): string => inline(text).map((piece) => piece.text).join("");
    const wanted = whyBlocks(why).flatMap((block) => (block.kind === "text" ? [block.text] : [block.intro, ...block.items]));
    expect(section.findAll("p, li").map((element) => element.text())).toEqual(wanted.map((text) => plain(text)));
    expect((await axe.run(wrapper.get(`main [data-catalog='${name}']`).element, axeOptions)).violations).toEqual([]);
  });

  it("focuses the component filter on / outside a field, never inside one", async () => {
    const { wrapper } = await open("/collapsible");
    const filter = wrapper.get<HTMLInputElement>("nav input[type=search]").element;
    document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
    await flushPromises();
    expect(document.activeElement).toBe(filter);
    filter.blur();
    const other = document.createElement("input");
    document.body.append(other);
    other.focus();
    other.dispatchEvent(new KeyboardEvent("keydown", { key: "/", bubbles: true }));
    await flushPromises();
    expect(document.activeElement).toBe(other);
  });

  it("describes the features on the home page, each link going to a real page or guide", async () => {
    const { wrapper } = await open("/");
    const known = new Set([...pages.map((page) => page.slug), ...guides.map((guide) => guide.slug)]);
    for (const feature of features) {
      for (const link of feature.links) expect(known.has(link.slug), link.slug).toBe(true);
    }
    const section = wrapper.get("section[aria-labelledby='features-heading']");
    expect(section.findAll("h3")).toHaveLength(features.length);
    expect(section.find("a[href='/list-engine']").text()).toBe("List engine");
  });

  it("lists the page's sections as links to their headings, in page order", async () => {
    const { wrapper } = await open("/collapsible");
    const nav = wrapper.get("nav[aria-label='Sections of this page']");
    const hashes = nav.findAll("a").map((link) => link.attributes("href")?.split("#")[1] ?? "");
    expect(hashes.at(-2)).toBe("keyboard");
    expect(hashes.at(-1)).toBe("accessibility");
    for (const id of hashes) expect(wrapper.find(`main [id='${id}']`).exists(), id).toBe(true);
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });

  it("opens the brand kits guide with a live kit and theme switch", async () => {
    const { router, wrapper } = await open("/brand-kits");
    expect(router.currentRoute.value.meta.title).toBe("Use your brand");
    expect(wrapper.get("main h1").text()).toBe("Use your brand");
    await wrapper.get("[data-testid=kit-fjord]").trigger("click");
    expect(wrapper.get("section[data-kit=fjord]").attributes("data-theme")).toBe("light");
    await wrapper.get("[data-testid=preview-dark]").trigger("click");
    expect(wrapper.get("section[data-kit=fjord]").attributes("data-theme")).toBe("dark");
    expect((await axe.run(wrapper.get("main").element, axeOptions)).violations).toEqual([]);
  });

  it("offers a skip link that moves focus to the page content", async () => {
    const { wrapper } = await open("/collapsible");
    await wrapper.get("a.skip-link").trigger("click");
    expect(document.activeElement?.id).toBe("main-content");
  });
});
