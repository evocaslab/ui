import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, reactive, ref } from "vue";

import {
  formatPageTitle,
  isHelpClosed,
  rememberHelpClosed,
  uiPageConfigKey,
  UiPageDashboard,
  UiPageDetail,
  UiPageForm,
  UiPageHeader,
  UiPageList,
  UiPageSettings,
  currentPageTitle,
  usePageTitle,
} from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const clean = async (): Promise<unknown[]> => (await axe.run(document.body, axeOptions)).violations;
const crumbs = [{ label: "Home", to: "/" }, { label: "Lists", to: "/lists" }, { label: "Report 7" }];
const help = { summary: "What this page does.", href: "https://example.com/docs" };

describe("usePageTitle", () => {
  it("formats title and suffix, and an empty title leaves the suffix", () => {
    expect(formatPageTitle("Lists", { suffix: "App" })).toBe("Lists – App");
    expect(formatPageTitle("", { suffix: "App" })).toBe("App");
    expect(formatPageTitle("Lists", { suffix: "App", separator: " | " })).toBe("Lists | App");
  });

  it("follows a ref and restores the previous title on unmount", async () => {
    document.title = "before";
    const title = ref("One");
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          usePageTitle(title, { suffix: "App" });
          return () => h("div");
        },
      }),
    );
    expect(document.title).toBe("One – App");
    title.value = "Two";
    await nextTick();
    expect(document.title).toBe("Two – App");
    wrapper.unmount();
    expect(document.title).toBe("before");
  });
});

describe("usePageTitle ownership", () => {
  it("keeps the next page title when the previous page unmounts after it", () => {
    document.title = "before";
    const page = (name: string) =>
      defineComponent({
        setup() {
          usePageTitle(name, { suffix: "App" });
          return () => h("div");
        },
      });
    const a = mountAttached(page("A"));
    const b = mountAttached(page("B"));
    a.unmount();
    expect(document.title).toBe("B – App");
    b.unmount();
  });
});

describe("usePageTitle parts, count and loading", () => {
  it("joins parts most specific first, drops empty ones and prefixes a positive count", () => {
    expect(formatPageTitle(["Item 4", null, "Backlog", " "], { suffix: "HQ", separator: " · " })).toBe("Item 4 · Backlog · HQ");
    expect(formatPageTitle(["Inbox"], { suffix: "HQ", count: 2 })).toBe("(2) Inbox – HQ");
    expect(formatPageTitle("Inbox", { suffix: "HQ", count: 0 })).toBe("Inbox – HQ");
  });

  it("follows parts, count and loading; the announcer title is empty while loading; the last page owns it", async () => {
    document.title = "before";
    const parts = ref<(string | undefined)[]>([undefined, "Backlog"]);
    const count = ref(0);
    const loading = ref(true);
    const first = mountAttached(
      defineComponent({
        setup() {
          usePageTitle(parts, { suffix: "HQ", separator: " · ", count, loading });
          return () => h("div");
        },
      }),
    );
    expect(document.title).toBe("Backlog · HQ");
    expect(currentPageTitle().announce).toBe("");
    loading.value = false;
    parts.value = ["Item 4", "Backlog"];
    count.value = 3;
    await nextTick();
    expect(document.title).toBe("(3) Item 4 · Backlog · HQ");
    expect(currentPageTitle().announce).toBe("(3) Item 4 · Backlog · HQ");
    const second = mountAttached(
      defineComponent({
        setup() {
          usePageTitle("Other");
          return () => h("div");
        },
      }),
    );
    expect(currentPageTitle().title).toBe("Other");
    first.unmount();
    expect(currentPageTitle().title).toBe("Other");
    second.unmount();
    expect(currentPageTitle().title).toBe("");
  });
});

describe("UiPageHeader", () => {
  it("renders one h1, ordered breadcrumbs and marks the last as the current page", async () => {
    const header = mountAttached(UiPageHeader, { props: { title: "Report 7", subtitle: "Weekly", crumbs, help } });
    expect(header.findAll("h1")).toHaveLength(1);
    const nav = header.get("nav");
    expect(nav.attributes("aria-label")).toBe("Breadcrumbs");
    expect(nav.findAll("ol > li")).toHaveLength(3);
    const current = nav.findAll("[aria-current=page]");
    expect(current).toHaveLength(1);
    expect(current[0]?.text()).toBe("Report 7");
    expect(current[0]?.element.tagName).toBe("SPAN");
    expect(nav.findAll("a").map((a) => a.attributes("href"))).toEqual(["/", "/lists"]);
    expect(header.text()).toContain("Weekly");
    expect(await clean()).toEqual([]);
  });

  it("shows an icon slot before the title, hidden from assistive tech", async () => {
    const header = mountAttached(UiPageHeader, { props: { title: "Home" }, slots: { icon: '<svg data-testid="i" />' } });
    const icon = header.get(".ui-page__icon");
    expect(icon.attributes("aria-hidden")).toBe("true");
    expect(icon.find("[data-testid=i]").exists()).toBe(true);
    expect(header.get("h1").text()).toBe("Home");
    expect(await clean()).toEqual([]);
    cleanup();
    expect(mountAttached(UiPageHeader, { props: { title: "Home" } }).find(".ui-page__icon").exists()).toBe(false);
  });

  it("emits navigate for a plain click but not for a modified click", async () => {
    const header = mountAttached(UiPageHeader, { props: { title: "T", crumbs } });
    await header.get("a").trigger("click", { ctrlKey: true });
    expect(header.emitted("navigate")).toBeUndefined();
    await header.get("a").trigger("click");
    expect(header.emitted("navigate")).toEqual([[crumbs[0]]]);
  });

  it("uses the link slot and the actions slot", () => {
    const header = mountAttached(UiPageHeader, {
      props: { title: "T", crumbs },
      slots: {
        link: ({ crumb, href }: { crumb: { label: string }; href: string }) => h("a", { class: "router", href }, crumb.label),
        actions: () => h("button", { type: "button" }, "Edit"),
      },
    });
    expect(header.findAll("a.router")).toHaveLength(2);
    expect(header.text()).toContain("Edit");
  });

  it("toggles the help panel with aria-expanded and aria-controls, with a docs link", async () => {
    const header = mountAttached(UiPageHeader, { props: { title: "T", help } });
    const button = header.get(".ui-page__help-btn");
    const panel = header.get(".ui-page__help-panel");
    expect(button.attributes("aria-controls")).toBe(panel.attributes("id"));
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(header.get(".ui-page__help-panel a").text()).toBe("Read the documentation");
    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(panel.attributes("hidden")).toBeDefined();
    expect(await clean()).toEqual([]);
  });

  it("remembers a closed help per helpKey in versioned storage", async () => {
    const first = mountAttached(UiPageHeader, { props: { title: "T", help, helpKey: "lists" } });
    await first.get(".ui-page__help-btn").trigger("click");
    expect(localStorage.getItem("ui.pagehelp.v1.lists")).toBe('{"closed":true}');
    const again = mountAttached(UiPageHeader, { props: { title: "T", help, helpKey: "lists" } });
    expect(again.get(".ui-page__help-btn").attributes("aria-expanded")).toBe("false");
    const other = mountAttached(UiPageHeader, { props: { title: "T", help, helpKey: "other" } });
    expect(other.get(".ui-page__help-btn").attributes("aria-expanded")).toBe("true");
    await again.get(".ui-page__help-btn").trigger("click");
    expect(isHelpClosed("lists")).toBe(false);
  });

  it("works when storage throws or holds garbage", () => {
    const broken = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } };
    expect(isHelpClosed("x", broken)).toBe(false);
    expect(() => { rememberHelpClosed("x", true, broken); }).not.toThrow();
    localStorage.setItem("ui.pagehelp.v1.x", "not json");
    expect(isHelpClosed("x")).toBe(false);
    localStorage.setItem("ui.pagehelp.v1.x", '{"closed":"yes"}');
    expect(isHelpClosed("x")).toBe(false);
  });

  it("has no help button without help, and takes configured texts", () => {
    const plain = mountAttached(UiPageHeader, { props: { title: "T" } });
    expect(plain.find(".ui-page__help-btn").exists()).toBe(false);
    expect(plain.find("nav").exists()).toBe(false);
    const translated = mountAttached(UiPageHeader, {
      props: { title: "T", crumbs, help },
      global: { provide: { [uiPageConfigKey as symbol]: { text: { breadcrumbs: "Шлях", help: "Довідка" } } } },
    });
    expect(translated.get("nav").attributes("aria-label")).toBe("Шлях");
    expect(translated.get(".ui-page__help-btn").text()).toBe("Довідка");
  });

  it("follows a language switch while mounted", async () => {
    const config = reactive({ text: { help: "Довідка" } });
    const page = mountAttached(UiPageHeader, {
      props: { title: "T", help },
      global: { provide: { [uiPageConfigKey as symbol]: config } },
    });
    config.text = { help: "Hilfe" };
    await nextTick();
    expect(page.get(".ui-page__help-btn").text()).toBe("Hilfe");
  });
});

describe("states shared by the templates", () => {
  const cases = [
    ["UiPageList", UiPageList],
    ["UiPageDetail", UiPageDetail],
    ["UiPageForm", UiPageForm],
    ["UiPageDashboard", UiPageDashboard],
  ] as const;

  describe.each(cases)("%s", (_name, component) => {
    const slots = { default: () => h("p", { class: "content" }, "Content") };

    it("shows content only when ready", () => {
      const ready = mountAttached(component, { props: { title: "T", status: "ready" }, slots });
      expect(ready.find(".content").exists()).toBe(true);
      expect(ready.find(".ui-page__state").exists()).toBe(false);
      expect(ready.findAll("h1")).toHaveLength(1);
    });

    it("loading is a busy status with a skeleton and no content", async () => {
      const page = mountAttached(component, { props: { title: "T", status: "loading" }, slots });
      expect(page.find(".content").exists()).toBe(false);
      const state = page.get("[role=status]");
      expect(state.attributes("aria-busy")).toBe("true");
      expect(state.text()).toContain("Loading");
      expect(page.find(".ui-list__skeleton").exists()).toBe(true);
      expect(await clean()).toEqual([]);
    });

    it("empty names the entity and error offers a retry with the given text", async () => {
      const empty = mountAttached(component, { props: { title: "T", status: "empty", name: "reports" }, slots });
      expect(empty.text()).toContain("Start by adding reports.");
      empty.unmount();
      const error = mountAttached(component, { props: { title: "T", status: "error", error: "Server said no" }, slots });
      expect(error.get("[role=alert]").text()).toContain("Server said no");
      await error.get("[role=alert] button").trigger("click");
      expect(error.emitted("retry")).toHaveLength(1);
      expect(await clean()).toEqual([]);
    });

    it("falls back to the default error text and replaces states by slot", () => {
      const error = mountAttached(component, { props: { title: "T", status: "error" }, slots });
      expect(error.text()).toContain("This page could not be loaded.");
      const custom = mountAttached(component, {
        props: { title: "T", status: "empty" },
        slots: { ...slots, empty: () => h("p", { class: "mine" }, "Add the first one") },
      });
      expect(custom.find(".mine").exists()).toBe(true);
      expect(custom.text()).not.toContain("Ready for your first item.");
    });

    it("shows forbidden state as an alert and replaces it by slot", async () => {
      const forbidden = mountAttached(component, { props: { title: "T", status: "forbidden" }, slots });
      expect(forbidden.find(".content").exists()).toBe(false);
      expect(forbidden.get("[role=alert]").text()).toContain("You do not have access to this page.");
      expect(await clean()).toEqual([]);
      forbidden.unmount();
      const custom = mountAttached(component, {
        props: { title: "T", status: "forbidden" },
        slots: { ...slots, forbidden: () => h("p", { class: "denied" }, "No permission") },
      });
      expect(custom.find(".denied").exists()).toBe(true);
      expect(custom.text()).not.toContain("You do not have access to this page.");
    });

    it("forwards the header slots and navigate", async () => {
      const page = mountAttached(component, {
        props: { title: "T", status: "ready", crumbs },
        slots: { ...slots, actions: () => h("button", { type: "button" }, "Act") },
      });
      expect(page.text()).toContain("Act");
      await page.get("nav a").trigger("click");
      expect(page.emitted("navigate")).toEqual([[crumbs[0]]]);
    });
  });
});

describe("UiPageList", () => {
  it("keeps the toolbar for empty and hides it while loading", () => {
    const slots = { toolbar: () => h("input", { "aria-label": "Search" }) };
    expect(mountAttached(UiPageList, { props: { title: "T", status: "empty" }, slots }).find("input").exists()).toBe(true);
    expect(mountAttached(UiPageList, { props: { title: "T", status: "ready" }, slots }).find("input").exists()).toBe(true);
    expect(mountAttached(UiPageList, { props: { title: "T", status: "loading" }, slots }).find("input").exists()).toBe(false);
  });

  it("renders before-toolbar between header and toolbar and after-list in every state", () => {
    const slots = {
      "before-toolbar": () => h("p", { class: "before-tb" }, "Notice"),
      toolbar: () => h("input", { "aria-label": "Search" }),
      "after-list": () => h("p", { class: "after-list" }, "Below"),
    };
    const ready = mountAttached(UiPageList, { props: { title: "T", status: "ready" }, slots });
    expect(ready.find(".before-tb").exists()).toBe(true);
    expect(ready.find(".after-list").exists()).toBe(true);
    ready.unmount();
    const errored = mountAttached(UiPageList, { props: { title: "T", status: "error" }, slots });
    expect(errored.find(".before-tb").exists()).toBe(true);
    expect(errored.find(".after-list").exists()).toBe(true);
  });
});

describe("UiPageDetail", () => {
  it("shows the aside beside the main content, and the gone state", async () => {
    const page = mountAttached(UiPageDetail, {
      props: { title: "T", status: "ready" },
      slots: { default: () => h("p", "Main"), aside: () => h("p", "Side") },
    });
    expect(page.get(".ui-page__aside").text()).toBe("Side");
    expect(page.get(".ui-page__layout").classes()).toContain("ui-page__layout--aside");
    expect(await clean()).toEqual([]);
    page.unmount();
    const gone = mountAttached(UiPageDetail, { props: { title: "T", status: "gone", name: "report" } });
    expect(gone.text()).toContain("This report was not found.");
    expect(gone.text()).toContain("deleted or moved");
    expect(await clean()).toEqual([]);
    gone.unmount();
    const goneSlot = mountAttached(UiPageDetail, { props: { title: "T", status: "gone" }, slots: { gone: () => h("a", { href: "/lists" }, "Back") } });
    expect(goneSlot.text()).toContain("Back");
    expect(goneSlot.text()).not.toContain("deleted or moved");
  });

  it("has no aside column without the slot", () => {
    const page = mountAttached(UiPageDetail, { props: { title: "T", status: "ready" }, slots: { default: () => h("p", "Main") } });
    expect(page.find(".ui-page__aside").exists()).toBe(false);
  });
});

describe("UiPageForm", () => {
  const slots = {
    default: () => h("label", ["Name ", h("input", { name: "n" })]),
    "actions-bar": ({ busy }: { busy: boolean }) => h("button", { type: "submit", disabled: busy }, "Save"),
  };

  it("emits submit instead of sending the form and has a sticky action bar", async () => {
    const page = mountAttached(UiPageForm, { props: { title: "Edit", status: "ready" }, slots });
    await page.get("form").trigger("submit");
    expect(page.emitted("submit")).toHaveLength(1);
    expect(page.get(".ui-page__actionbar").text()).toBe("Save");
    expect(page.get("form").attributes("aria-busy")).toBeUndefined();
    expect(await clean()).toEqual([]);
  });

  it("disables the fields and tells the bar while busy", async () => {
    const page = mountAttached(UiPageForm, { props: { title: "Edit", status: "ready", busy: true }, slots });
    expect(page.get("form").attributes("aria-busy")).toBe("true");
    expect(page.get("fieldset").attributes("disabled")).toBeDefined();
    expect(page.get("input").element.matches(":disabled")).toBe(true);
    expect(page.get(".ui-page__actionbar button").attributes("disabled")).toBeDefined();
    expect(await clean()).toEqual([]);
  });

  it("shows a gone state for a record that is missing", () => {
    const page = mountAttached(UiPageForm, { props: { title: "Edit", status: "gone" }, slots });
    expect(page.find("form").exists()).toBe(false);
    expect(page.text()).toContain("This page was not found.");
  });
});

describe("UiPageDashboard", () => {
  it("lays the widgets out in a grid", () => {
    const page = mountAttached(UiPageDashboard, {
      props: { title: "T", status: "ready" },
      slots: { default: () => [h("div", "A"), h("div", "B")] },
    });
    expect(page.get(".ui-page__grid").findAll("div")).toHaveLength(2);
  });
});

describe("UiPageSettings", () => {
  const sections = [
    { id: "profile", label: "Profile", description: "Who you are" },
    { id: "alerts", label: "Alerts" },
  ];
  const slots = {
    "section-profile": () => h("p", "Profile form"),
    "section-alerts": () => h("p", "Alert form"),
  };

  it("renders a labelled section per entry with its slot and a section list", async () => {
    const page = mountAttached(UiPageSettings, { props: { title: "Settings", status: "ready", sections }, slots });
    const rendered = page.findAll("section");
    expect(rendered).toHaveLength(2);
    for (const section of rendered) {
      const heading = page.get(`#${section.attributes("aria-labelledby")}`);
      expect(heading.element.tagName).toBe("H2");
    }
    expect(rendered[0]?.text()).toContain("Profile form");
    expect(rendered[0]?.text()).toContain("Who you are");
    expect(page.get("nav[aria-label='On this page']").findAll("a")).toHaveLength(2);
    expect(await clean()).toEqual([]);
  });

  it("focuses the section when its list entry is clicked", async () => {
    const page = mountAttached(UiPageSettings, { props: { title: "Settings", status: "ready", sections }, slots });
    await page.findAll(".ui-page__sections a")[1]?.trigger("click");
    expect(document.activeElement).toBe(page.findAll("section")[1]?.element);
  });

  it("shows states instead of the sections", () => {
    const page = mountAttached(UiPageSettings, { props: { title: "Settings", status: "loading", sections }, slots });
    expect(page.find("section").exists()).toBe(false);
    expect(page.find(".ui-page__sections").exists()).toBe(false);
  });

  it("draws a section's icon in the list and on its heading, hidden from screen readers", async () => {
    const withIcon = [{ id: "profile", label: "Profile", icon: "M1 1h2v2z" }, sections[1]];
    const page = mountAttached(UiPageSettings, { props: { title: "Settings", status: "ready", sections: withIcon }, slots });
    for (const selector of [".ui-page__sections a", ".ui-page__section-title"]) {
      const [marked, plain] = page.findAll(selector);
      expect(marked?.get("svg").attributes("aria-hidden")).toBe("true");
      expect(marked?.get("path").attributes("d")).toBe("M1 1h2v2z");
      expect(marked?.text()).toBe("Profile");
      expect(plain?.find("svg").exists()).toBe(false);
    }
    expect(await clean()).toEqual([]);
  });
});
