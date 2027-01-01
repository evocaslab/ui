import { flushPromises } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import { type Pin, type PinsStore, type SavedView, type SavedViewsStore, usePins, useSavedViews } from "../src";

const query = { q: "", sort: null, filters: {}, page: 1 };

/** A server-like store: each accepted write bumps the version; a write with an old version is refused. */
function versionedServer<T>(initial: T[]) {
  const state = { list: initial, version: 1, seen: [] as (string | undefined)[] };
  return {
    state,
    read: async (): Promise<T[]> => state.list,
    write: async (list: T[], version?: string): Promise<{ version: string }> => {
      state.seen.push(version);
      if (version !== undefined && version !== String(state.version)) throw new Error("stale");
      state.list = list;
      state.version += 1;
      return { version: String(state.version) };
    },
  };
}

describe("store versions", () => {
  it("pins: the version a write returns goes back with the next write", async () => {
    const server = versionedServer<Pin>([]);
    const store: PinsStore = { read: server.read, write: server.write };
    const pins = usePins(store);
    await flushPromises();
    pins.toggle("a");
    await flushPromises();
    pins.toggle("b");
    await flushPromises();
    expect(server.state.seen).toEqual([undefined, "2"]);
    expect(server.state.list.map((pin) => pin.location)).toEqual(["a", "b"]);
  });

  it("pins: a stale write is refused, then the list is read again and error is set", async () => {
    const server = versionedServer<Pin>([]);
    const pins = usePins({ read: server.read, write: server.write });
    await flushPromises();
    pins.toggle("a");
    await flushPromises();
    // Another device writes meanwhile.
    server.state.list = [{ location: "a" }, { location: "other" }];
    server.state.version += 1;
    pins.toggle("b");
    await flushPromises();
    expect(pins.error.value).toBeInstanceOf(Error);
    expect(pins.pins.value.map((pin) => pin.location)).toEqual(["a", "other"]);
    // The next write carries no stale version, so it is accepted.
    pins.toggle("c");
    await flushPromises();
    expect(pins.error.value).toBeNull();
    expect(server.state.list.map((pin) => pin.location)).toEqual(["a", "other", "c"]);
  });

  it("saved views: the version round-trips and a stale refusal re-reads", async () => {
    const server = versionedServer<SavedView>([]);
    const store: SavedViewsStore = { read: async () => server.read(), write: async (_id, views, version) => server.write(views, version) };
    const views = useSavedViews("t.versions", store);
    await flushPromises();
    views.save("One", query);
    await flushPromises();
    views.save("Two", query);
    await flushPromises();
    expect(server.state.seen).toEqual([undefined, "2"]);
    server.state.list = [...server.state.list, { name: "Elsewhere", query }];
    server.state.version += 1;
    views.save("Three", query);
    await flushPromises();
    expect(views.error.value).toBeInstanceOf(Error);
    expect(views.views.value.map((view) => view.name)).toEqual(["One", "Two", "Elsewhere"]);
  });

  it("a store without versions is unchanged: no version is passed and a returned nothing is fine", async () => {
    const seen: (string | undefined)[] = [];
    const store: PinsStore = {
      read: () => [],
      write: (_list, version) => {
        seen.push(version);
      },
    };
    const pins = usePins(store);
    pins.toggle("a");
    pins.toggle("b");
    await flushPromises();
    expect(seen).toEqual([undefined, undefined]);
    expect(pins.error.value).toBeNull();
    const viewsSeen: (string | undefined)[] = [];
    const views = useSavedViews("t.plain", { read: () => [], write: (_id, _views, version) => void viewsSeen.push(version) });
    views.save("One", query);
    views.save("Two", query);
    expect(viewsSeen).toEqual([undefined, undefined]);
  });
});

describe("saved views after a refused write", () => {
  it("does not send the writes queued behind it, so the server's list stays", async () => {
    const server = versionedServer<SavedView>([]);
    const views = useSavedViews("t.queued", { read: async () => server.read(), write: async (_id, list, version) => server.write(list, version) });
    await flushPromises();
    views.save("One", query);
    await flushPromises();
    server.state.list = [...server.state.list, { name: "Elsewhere", query }];
    server.state.version += 1;
    views.save("Two", query);
    views.save("Three", query);
    await flushPromises();
    expect(server.state.list.map((view) => view.name)).toEqual(["One", "Elsewhere"]);
    expect(views.views.value.map((view) => view.name)).toEqual(["One", "Elsewhere"]);
    expect(views.error.value).toBeInstanceOf(Error);
    // A change made after the re-read is sent again.
    views.save("Four", query);
    await flushPromises();
    expect(server.state.list.map((view) => view.name)).toEqual(["One", "Elsewhere", "Four"]);
    expect(views.error.value).toBeNull();
  });
});
