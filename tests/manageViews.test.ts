import { flushPromises } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { browserSavedViewsStore, useSavedViews, type ListQuery, type SavedView, type SavedViewsStore } from "../src";
import { cleanup } from "./helpers";

const ID = "test.manage";
const query = (q = ""): ListQuery => ({ page: 1, q, sort: null, filters: {} });
const names = (views: { views: { value: SavedView[] } }): string[] => views.views.value.map((view) => view.name);

function seeded(...list: string[]) {
  const views = useSavedViews(ID);
  for (const name of list) views.save(name, query(name));
  return views;
}
const reload = () => useSavedViews(ID);

/** A view another user shared: what a server store returns, with `owner` set. */
const foreign: SavedView = { name: "Team", owner: "Ann", sharedWith: "team", query: { q: "team", sort: null, filters: {} } };

/** The browser store with another user's view already in the list. */
function withForeign(): void {
  browserSavedViewsStore().write(ID, [foreign]);
}

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("order", () => {
  it("keeps a view's place when it is saved again", () => {
    const views = seeded("A", "B", "C");
    views.save("A", query("new"));
    expect(names(views)).toEqual(["A", "B", "C"]);
    expect(views.query("A")?.q).toBe("new");
  });

  it("moves a view up or down and stores the order", () => {
    const views = seeded("A", "B", "C");
    views.move("C", "up");
    expect(names(views)).toEqual(["A", "C", "B"]);
    views.move("A", "down");
    expect(names(views)).toEqual(["C", "A", "B"]);
    expect(names(reload())).toEqual(["C", "A", "B"]);
  });

  it("does nothing past either end or for an unknown name", () => {
    const views = seeded("A", "B");
    views.move("A", "up");
    views.move("B", "down");
    views.move("Z", "up");
    expect(names(views)).toEqual(["A", "B"]);
  });
});

describe("rename", () => {
  it("keeps the place, the default and the content", () => {
    const views = seeded("A", "B");
    expect(views.rename("A", "  Alpha ")).toBe(true);
    expect(names(views)).toEqual(["Alpha", "B"]);
    expect(views.defaultName.value).toBe("Alpha");
    expect(reload().defaultName.value).toBe("Alpha");
    expect(reload().query("Alpha")?.q).toBe("A");
  });

  it("refuses an empty, taken or unknown name", () => {
    const views = seeded("A", "B");
    expect(views.rename("A", " ")).toBe(false);
    expect(views.rename("A", "B")).toBe(false);
    expect(views.rename("Z", "Y")).toBe(false);
    expect(names(views)).toEqual(["A", "B"]);
  });

  it("accepts the same name as no change", () => {
    const views = seeded("A");
    expect(views.rename("A", "A")).toBe(true);
    expect(names(views)).toEqual(["A"]);
  });
});

describe("duplicate", () => {
  it("inserts a private copy after the source and does not take the default", () => {
    const views = seeded("A", "B");
    views.setScope("A", "team");
    expect(views.duplicate("A", "A (copy)")).toBe("A (copy)");
    expect(names(views)).toEqual(["A", "A (copy)", "B"]);
    expect(views.views.value[1]?.sharedWith).toBeUndefined();
    expect(views.query("A (copy)")?.q).toBe("A");
    expect(views.defaultName.value).toBe("A");
  });

  it("numbers the copy when the name is taken", () => {
    const views = seeded("A");
    views.duplicate("A", "A (copy)");
    expect(views.duplicate("A", "A (copy)")).toBe("A (copy) 2");
    expect(views.duplicate("A", "A (copy)")).toBe("A (copy) 3");
  });

  it("keeps a saved filter a saved filter, and returns null for an unknown name", () => {
    const views = useSavedViews(ID);
    views.saveFilters("F", query("f"));
    views.duplicate("F", "F (copy)");
    expect(views.kind("F (copy)")).toBe("filters");
    expect(views.duplicate("Z", "Z (copy)")).toBeNull();
  });
});

describe("remove with undo", () => {
  it("puts the view back where it was, and the default with it", () => {
    const views = seeded("A", "B", "C");
    views.setDefault("B");
    const restore = views.remove("B");
    expect(names(views)).toEqual(["A", "C"]);
    expect(views.defaultChange.value).toEqual({ from: "B", to: "A" });
    expect(restore?.()).toBe(true);
    expect(names(views)).toEqual(["A", "B", "C"]);
    expect(views.defaultName.value).toBe("B");
    expect(views.defaultChange.value).toBeNull();
    expect(names(reload())).toEqual(["A", "B", "C"]);
    expect(reload().defaultName.value).toBe("B");
  });

  it("makes the first view in the list, as ordered by the user, the default after a removal", () => {
    const views = seeded("A", "B", "C");
    views.move("C", "up");
    views.move("C", "up");
    views.remove("A");
    expect(views.defaultName.value).toBe("C");
  });

  it("keeps the current default when another view comes back", () => {
    const views = seeded("A", "B");
    const restore = views.remove("B");
    restore?.();
    expect(views.defaultName.value).toBe("A");
  });

  it("restores once, and not over a view saved under the name meanwhile", () => {
    const views = seeded("A", "B");
    const restore = views.remove("B");
    views.save("B", query("newer"));
    expect(restore?.()).toBe(false);
    expect(views.query("B")?.q).toBe("newer");
    expect(names(views)).toEqual(["A", "B"]);
  });

  it("returns null when nothing was removed", () => {
    expect(seeded("A").remove("Z")).toBeNull();
  });
});

describe("scope", () => {
  it("is private until a target is set, and survives saving again", () => {
    const views = seeded("A");
    expect(views.views.value[0]?.sharedWith).toBeUndefined();
    views.setScope("A", "team");
    views.save("A", query("new"));
    expect(reload().views.value[0]?.sharedWith).toBe("team");
    views.setScope("A", null);
    expect(reload().views.value[0]).not.toHaveProperty("sharedWith");
  });
});

describe("another user's shared view", () => {
  it("is read-only: no rename, delete, scope change or overwrite", () => {
    withForeign();
    const views = useSavedViews(ID);
    expect(views.readOnly("Team")).toBe(true);
    expect(views.rename("Team", "Mine")).toBe(false);
    expect(views.remove("Team")).toBeNull();
    views.setScope("Team", null);
    expect(() => views.save("Team", query("mine"))).toThrow(/Team/);
    expect(views.views.value).toEqual([foreign]);
  });

  it("can be duplicated into an own private view", () => {
    withForeign();
    const views = useSavedViews(ID);
    views.duplicate("Team", "Team (copy)");
    const copy = views.views.value[1];
    expect(copy?.owner).toBeUndefined();
    expect(copy?.sharedWith).toBeUndefined();
    expect(views.readOnly("Team (copy)")).toBe(false);
  });

  it("can be moved and chosen as this user's default, but never becomes it by itself", () => {
    withForeign();
    const views = useSavedViews(ID);
    expect(views.defaultName.value).toBeNull();
    views.save("Mine", query("mine"));
    expect(views.defaultName.value).toBe("Mine");
    views.move("Team", "down");
    expect(names(views)).toEqual(["Mine", "Team"]);
    views.setDefault("Team");
    expect(reload().defaultName.value).toBe("Team");
  });
});

describe("async store", () => {
  function slow(initial: SavedView[]) {
    let stored = initial;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const store: SavedViewsStore = {
      read: () => gate.then(() => stored),
      write: (_id, views) => {
        stored = views;
      },
    };
    return { store, release, stored: () => stored };
  }

  it("keeps the order and the scope of a view saved again while the read runs", async () => {
    const server = slow([
      { name: "A", sharedWith: "team", query: { q: "a", sort: null, filters: {} } },
      { name: "B", query: { q: "b", sort: null, filters: {} } },
    ]);
    const views = useSavedViews(ID, server.store);
    views.save("A", query("new"));
    server.release();
    await flushPromises();
    expect(names(views)).toEqual(["A", "B"]);
    expect(server.stored()[0]?.sharedWith).toBe("team");
    expect(server.stored()[0]?.query.q).toBe("new");
  });
});
