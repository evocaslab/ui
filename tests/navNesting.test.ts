import axe from "axe-core";
import { afterEach, describe, expect, it } from "vitest";
import { h } from "vue";

import { activeNavGroupId, activeNavId, activeNavParentId, capBadge, defineNav, rollUpBadges, UiNav, visibleNav } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

afterEach(cleanup);

const tree = defineNav([
  {
    id: "work",
    label: "Work",
    icon: "briefcase",
    items: [
      { id: "inbox", label: "Inbox", to: "/inbox", icon: "mail", badge: 3, badgeLabel: "3 unread" },
      {
        id: "settings",
        label: "Settings",
        to: "/settings",
        items: [
          { id: "users", label: "Users", to: "/settings/users", badge: 2, permission: "users:read" },
          { id: "roles", label: "Roles", to: "/settings/roles", badge: "new" },
          { id: "orders", label: "Orders", to: "/settings/orders", badge: 412, badgeLabel: "412 orders", rollUp: false },
        ],
      },
    ],
  },
  { id: "docs", label: "Docs", icon: "book", items: [{ id: "guide", label: "Guide", to: "/guide", badge: 150 }] },
]);
const closed = (): boolean => false;

describe("rollUpBadges", () => {
  it("sums a closed group and a closed parent, own badge and children", () => {
    const result = rollUpBadges(tree, closed);
    expect(result.groups.work).toEqual({ kind: "count", count: 5 });
    expect(result.items.settings).toEqual({ kind: "count", count: 2 });
  });

  it("shows nothing for an open group, and nothing at all when everything is open", () => {
    const result = rollUpBadges(tree, (id) => id === "work");
    expect(result.groups.work).toBeUndefined();
    expect(result.items.settings).toBeDefined();
    expect(rollUpBadges(tree, () => true)).toEqual({ groups: {}, items: {} });
  });

  it("keeps the full sum above the cap and caps the visible text at 99+", () => {
    expect(rollUpBadges(tree, closed).groups.docs).toEqual({ kind: "count", count: 150 });
    expect(capBadge(99)).toBe("99");
    expect(capBadge(100)).toBe("99+");
  });

  it("makes a dot when only dots are hidden, and a number wins over a dot", () => {
    const dots = defineNav([
      { id: "g", label: "G", items: [{ id: "a", label: "A", to: "/a", badge: "new" }, { id: "b", label: "B", to: "/b", badge: 4, badgeKind: "dot" }] },
    ]);
    expect(rollUpBadges(dots, closed).groups.g).toEqual({ kind: "dot", count: 0 });
    const mixed = defineNav([{ id: "g", label: "G", items: [{ id: "a", label: "A", to: "/a", badge: "new" }, { id: "b", label: "B", to: "/b", badge: 4 }] }]);
    expect(rollUpBadges(mixed, closed).groups.g).toEqual({ kind: "count", count: 4 });
  });

  it("ignores zero and empty badges", () => {
    const none = defineNav([{ id: "g", label: "G", items: [{ id: "a", label: "A", to: "/a", badge: 0 }, { id: "b", label: "B", to: "/b", badge: "" }] }]);
    expect(rollUpBadges(none, closed)).toEqual({ groups: {}, items: {} });
  });

  it("leaves out entries with rollUp false; a parent with rollUp false takes nothing from its children", () => {
    const out = defineNav([
      { id: "g", label: "G", items: [{ id: "p", label: "P", to: "/p", rollUp: false, items: [{ id: "c", label: "C", to: "/p/c", badge: 9 }] }] },
    ]);
    expect(rollUpBadges(out, closed)).toEqual({ groups: {}, items: {} });
    expect(rollUpBadges(tree, closed).groups.work?.count).toBe(5); // the 412 orders are not in the sum
  });

  it("rolls every group and parent up in the rail, whatever is open", () => {
    const result = rollUpBadges(tree, () => true, true);
    expect(result.groups.work).toEqual({ kind: "count", count: 5 });
    expect(result.items.settings).toBeDefined();
  });

  it("counts only what the user may see", () => {
    const result = rollUpBadges(visibleNav(tree, (permission) => permission !== "users:read"), closed);
    expect(result.groups.work).toEqual({ kind: "count", count: 3 });
    expect(result.items.settings).toEqual({ kind: "dot", count: 0 }); // only the "new" flag of Roles is left
  });
});

describe("visibleNav and the active entry with children", () => {
  it("hides a refused child, and a refused parent with its children", () => {
    const children = (can: (permission: string) => boolean) => visibleNav(tree, can)[0]?.items.find((item) => item.id === "settings")?.items?.map((c) => c.id);
    expect(children(() => true)).toEqual(["users", "roles", "orders"]);
    expect(children((permission) => permission !== "users:read")).toEqual(["roles", "orders"]);
    const guarded = defineNav([{ id: "g", label: "G", items: [{ id: "p", label: "P", to: "/p", permission: "p", items: [{ id: "c", label: "C", to: "/p/c" }] }] }]);
    expect(visibleNav(guarded, () => false)).toEqual([]);
  });

  it("finds a child as the current entry, with its parent and group", () => {
    expect(activeNavId(tree, "/settings/roles")).toBe("roles");
    expect(activeNavId(tree, "/settings")).toBe("settings");
    expect(activeNavParentId(tree, "/settings/roles")).toBe("settings");
    expect(activeNavParentId(tree, "/inbox")).toBeUndefined();
    expect(activeNavGroupId(tree, "/settings/roles")).toBe("work");
  });
});

describe("UiNav with children and counts", () => {
  const props = { groups: tree, url: "/inbox", label: "Main", can: () => true };
  const link = (nav: ReturnType<typeof mountAttached>, name: string) => nav.findAll("a").find((a) => a.find(".ui-nav__label").text() === name);
  const groupButton = (nav: ReturnType<typeof mountAttached>, name: string) => nav.findAll("button[aria-expanded]").find((b) => b.text().startsWith(name));

  it("shows children after a toggle button, closed by default, with the state in aria-expanded", async () => {
    const nav = mountAttached(UiNav, { props });
    const toggle = nav.find("button.ui-nav__toggle");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(toggle.attributes("aria-label")).toBe("Sub-pages of Settings");
    const list = nav.find(`#${CSS.escape(toggle.attributes("aria-controls") ?? "")}`);
    expect(list.attributes("hidden")).toBeDefined();
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(list.attributes("hidden")).toBeUndefined();
    expect(nav.find("[role=menu], [role=menuitem], [role=tree]").exists()).toBe(false);
  });

  it("opens the parent of the current child and marks only the child current", () => {
    const nav = mountAttached(UiNav, { props: { ...props, url: "/settings/roles" } });
    expect(nav.find("button.ui-nav__toggle").attributes("aria-expanded")).toBe("true");
    expect(nav.findAll("[aria-current=page]")).toHaveLength(1);
    expect(nav.find("[aria-current=page]").text()).toContain("Roles");
  });

  it("puts the full rolled-up count in the name of a closed parent and a closed group, no live region", async () => {
    const nav = mountAttached(UiNav, { props });
    expect(link(nav, "Settings")?.text()).toContain("2 new inside");
    expect(link(nav, "Settings")?.find("[aria-hidden]").text()).toBe("2");
    expect(link(nav, "Inbox")?.text()).toContain("3 unread");
    await nav.find("button.ui-nav__toggle").trigger("click");
    expect(link(nav, "Settings")?.text()).not.toContain("new inside");
    expect(link(nav, "Users")?.text()).toContain("2");
    const docs = groupButton(nav, "Docs");
    expect(docs?.attributes("aria-expanded")).toBe("true");
    await docs?.trigger("click");
    expect(docs?.attributes("aria-expanded")).toBe("false");
    expect(docs?.text()).toContain("150 new inside");
    expect(docs?.find("[aria-hidden]").text()).toBe("99+");
    expect(nav.find("[aria-live], [role=status], [role=alert]").exists()).toBe(false);
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("shows a dot for hidden dots and names it", async () => {
    const dots = defineNav([
      { id: "a", label: "A", items: [{ id: "x", label: "X", to: "/x", badge: "new" }] },
      { id: "b", label: "B", items: [{ id: "y", label: "Y", to: "/y" }] },
    ]);
    const nav = mountAttached(UiNav, { props: { groups: dots, url: "/y", label: "Main" } });
    const button = groupButton(nav, "A");
    await button?.trigger("click");
    expect(button?.text()).toContain("something new inside");
    expect(button?.find(".ui-nav__badge--dot").exists()).toBe(true);
  });

  it("drops a hidden child's count, and honours rollUp false", async () => {
    const nav = mountAttached(UiNav, { props: { ...props, can: (permission: string) => permission !== "users:read" } });
    expect(link(nav, "Settings")?.find("[aria-hidden]").text()).toBe(""); // a dot: Users (2) is gone, so no number
    expect(link(nav, "Settings")?.text()).not.toContain("2 new");
    const out = defineNav([
      { id: "g", label: "G", items: [{ id: "o", label: "Orders", to: "/o", badge: 412, badgeLabel: "412 orders", rollUp: false }] },
      { id: "h", label: "H", items: [{ id: "i", label: "I", to: "/i" }] },
    ]);
    const other = mountAttached(UiNav, { props: { groups: out, url: "/i", label: "Main" } });
    const group = groupButton(other, "G");
    await group?.trigger("click");
    expect(group?.find(".ui-nav__badge").exists()).toBe(false);
    expect(link(other, "Orders")?.text()).toContain("412 orders");
  });

  it("gives the rail one mark per group with the sum, and no children", async () => {
    const nav = mountAttached(UiNav, { props: { ...props, collapsed: true } });
    const marks = nav.findAll(".ui-nav__group-mark");
    expect(marks).toHaveLength(2);
    expect(marks[0]?.text()).toBe("5");
    expect(marks[1]?.text()).toBe("99+");
    expect(nav.findAll("section").map((s) => s.attributes("aria-label"))).toEqual(["Work, 5 new inside", "Docs, 150 new inside"]);
    expect(nav.find("button.ui-nav__toggle").exists()).toBe(false);
    expect(nav.text()).not.toContain("Roles");
    expect((await axe.run(document.body, axeOptions)).violations).toEqual([]);
  });

  it("hands icons to the slots and skips hidden children with the arrow keys", async () => {
    const nav = mountAttached(UiNav, {
      props,
      slots: {
        icon: (slot: { item: { icon?: string } }) => h("i", { class: "ico" }, slot.item.icon ?? ""),
        "group-icon": (slot: { group: { icon?: string } }) => h("i", { class: "gico" }, slot.group.icon ?? ""),
      },
    });
    expect(nav.findAll(".gico").map((i) => i.text())).toEqual(["briefcase", "book"]);
    expect(link(nav, "Inbox")?.find(".ico").text()).toBe("mail");
    const settings = link(nav, "Settings");
    (settings?.element as HTMLElement).focus(); // as: a DOMWrapper element is typed Element
    // Settings' hidden children are skipped; the next stop is the "Docs" group button, then its entry.
    await nav.get("nav").trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement?.textContent).toContain("Docs");
    await nav.get("nav").trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(link(nav, "Guide")?.element);
  });
});
