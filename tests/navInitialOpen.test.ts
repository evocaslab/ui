// Which groups a UiNav starts with: all (the default) or only the current page's (`initialOpen`), with `persistKey`
// memory, a current page that changes after mount, and what a group the user closed does.
import axe from "axe-core";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { defineComponent, h, nextTick, ref } from "vue";

import { defineNav, UiNav } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

const groups = defineNav([
  { id: "work", label: "Work", items: [{ id: "lists", label: "Lists", to: "/lists" }] },
  {
    id: "admin",
    label: "Admin",
    items: [
      { id: "users", label: "Users", to: "/users", badge: 2 },
      { id: "roles", label: "Roles", to: "/roles" },
    ],
  },
  { id: "help", label: "Help", items: [{ id: "docs", label: "Docs", to: "/docs" }] },
]);

interface Options {
  url?: string;
  initialOpen?: "all" | "current";
  persistKey?: string;
  collapsed?: boolean;
}

// The app around the menu: `url` and `collapsed` change after mount.
const url = ref("/lists");
const collapsed = ref(false);

async function mountNav(options: Options = {}) {
  url.value = options.url ?? "/lists";
  collapsed.value = options.collapsed ?? false;
  const wrapper = mountAttached(
    defineComponent({
      render: () => h(UiNav, { ...options, groups, label: "Main", url: url.value, collapsed: collapsed.value }),
    }),
  );
  await nextTick();
  return wrapper;
}
type Nav = Awaited<ReturnType<typeof mountNav>>;

const triggers = (nav: Nav) => nav.findAll(".ui-collapsible__trigger");
const open = (nav: Nav): boolean[] => triggers(nav).map((trigger) => trigger.attributes("aria-expanded") === "true");
/** The menu settles in two ticks: the props arrive, then a group that opens reports it back. */
async function settle(): Promise<void> {
  await nextTick();
  await nextTick();
}
async function goTo(next: string): Promise<void> {
  url.value = next;
  await settle();
}
async function rail(on: boolean): Promise<void> {
  collapsed.value = on;
  await settle();
}
async function press(nav: Nav, group: number): Promise<void> {
  await triggers(nav)[group]?.trigger("click");
  await nextTick();
}
function remount(options: Options): Promise<Nav> {
  cleanup();
  return mountNav(options);
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("initialOpen", () => {
  it("starts with every group open by default", async () => {
    expect(open(await mountNav())).toEqual([true, true, true]);
  });

  it("current opens only the group of the current page", async () => {
    const nav = await mountNav({ initialOpen: "current", url: "/roles?tab=a" });
    expect(open(nav)).toEqual([false, true, false]);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("current with no current page starts with every group closed", async () => {
    expect(open(await mountNav({ initialOpen: "current", url: "/nowhere" }))).toEqual([false, false, false]);
  });

  it("rolls the counts of a group that starts closed up to its header", async () => {
    const nav = await mountNav({ initialOpen: "current" });
    expect(triggers(nav)[1]?.text()).toContain("2 new inside");
  });

  it("opens the group of a new current page and leaves the previous one open", async () => {
    const nav = await mountNav({ initialOpen: "current" });
    await goTo("/users");
    expect(open(nav)).toEqual([true, true, false]);
    await goTo("/docs");
    expect(open(nav)).toEqual([true, true, true]);
  });

  it("keeps a group the user closed closed while the page moves inside it, and reveals it on coming back", async () => {
    const nav = await mountNav({ initialOpen: "current", url: "/users" });
    await press(nav, 1);
    await goTo("/roles");
    expect(open(nav)).toEqual([false, false, false]);
    await goTo("/lists");
    await goTo("/users");
    expect(open(nav)).toEqual([true, true, false]);
  });

  it("keeps the folded start after a trip through the icon rail", async () => {
    const nav = await mountNav({ initialOpen: "current" });
    await rail(true);
    await goTo("/users");
    await rail(false);
    expect(open(nav)).toEqual([true, true, false]);
  });

  it("computes the start of the groups when a menu mounted as a rail unfolds", async () => {
    const nav = await mountNav({ initialOpen: "current", collapsed: true });
    await rail(false);
    expect(open(nav)).toEqual([true, false, false]);
  });
});

describe("persistKey", () => {
  it("remembers a group the user opened in a folded menu", async () => {
    const options: Options = { initialOpen: "current", persistKey: "app.nav" };
    await press(await mountNav(options), 2);
    expect(open(await remount(options))).toEqual([true, false, true]);
  });

  it("remembers a group the user closed with the default start", async () => {
    const options: Options = { persistKey: "app.nav" };
    await press(await mountNav(options), 2);
    const nav = await remount(options);
    expect(open(nav)).toEqual([true, true, false]);
    expect(triggers(nav)).toHaveLength(3);
  });

  it("rolls up the counts of a group remembered as closed", async () => {
    const options: Options = { persistKey: "app.nav" };
    await press(await mountNav(options), 1);
    expect(triggers(await remount(options))[1]?.text()).toContain("2 new inside");
  });

  it("opens the current page's group even when it was remembered closed, without forgetting the choice", async () => {
    const options: Options = { initialOpen: "current", persistKey: "app.nav" };
    await press(await mountNav(options), 0);
    expect(open(await remount(options))).toEqual([true, false, false]);
    expect(open(await remount({ ...options, url: "/users" }))).toEqual([false, true, false]);
  });

  it("does not remember a group that was only revealed", async () => {
    const options: Options = { initialOpen: "current", persistKey: "app.nav" };
    await mountNav(options);
    await goTo("/users");
    expect(open(await remount(options))).toEqual([true, false, false]);
  });
});
