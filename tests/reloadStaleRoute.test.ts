import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { isStaleChunkError, reloadOnStaleRoute } from "../src/shell/reloadStaleRoute";

const GONE = "Failed to fetch dynamically imported module: /assets/LazyPage-1a2b.js";

/** A router whose `/lazy` pages fail to load with `failure`, as after a deploy removed their files. */
function router(failure: () => Error = () => new TypeError(GONE)): Router {
  const page = { render: () => null };
  return createRouter({
    history: createMemoryHistory("/app/"),
    routes: [
      { path: "/", component: page },
      { path: "/other", component: page },
      { path: "/lazy/:id", component: () => Promise.reject(failure()) },
    ],
  });
}

const open = async (target: Router, path: string): Promise<unknown> => target.push(path).catch(() => undefined);

afterEach(() => {
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe("isStaleChunkError", () => {
  it("names a removed script or stylesheet of a lazy page, in each browser's words", () => {
    expect(isStaleChunkError(new TypeError(GONE))).toBe(true);
    expect(isStaleChunkError(new TypeError("error loading dynamically imported module: /a.js"))).toBe(true);
    expect(isStaleChunkError(new TypeError("Importing a module script failed."))).toBe(true);
    expect(isStaleChunkError(new Error("Unable to preload CSS for /assets/a.css"))).toBe(true);
  });

  it("leaves other errors alone", () => {
    expect(isStaleChunkError(new TypeError("Failed to fetch"))).toBe(false);
    expect(isStaleChunkError("Unable to preload CSS")).toBe(false);
    expect(isStaleChunkError(undefined)).toBe(false);
  });
});

describe("reloadOnStaleRoute", () => {
  it("loads the page that was asked for from the server, with the router's base", async () => {
    const target = router();
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7?tab=2");

    expect(navigate.mock.calls).toEqual([["/app/lazy/7?tab=2"]]);
  });

  it("does not reload twice for the same page, also after the reload", async () => {
    const navigate = vi.fn();
    const before = router();
    reloadOnStaleRoute(before, { navigate });
    await open(before, "/lazy/7");

    // The reloaded tab: a new router, the same session storage, the page still not there.
    const after = router();
    reloadOnStaleRoute(after, { navigate });
    await open(after, "/lazy/7");

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("may reload again once a navigation has succeeded", async () => {
    const target = router();
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7");
    await open(target, "/other");
    await open(target, "/lazy/7");

    expect(navigate).toHaveBeenCalledTimes(2);
  });

  it("keeps the mark when a navigation is refused", async () => {
    const target = router();
    target.beforeEach((to) => to.path !== "/other");
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7");
    await open(target, "/other");
    await open(target, "/lazy/7");

    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it("stays on the page while the browser is offline: a reload would lose it", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    const target = router();
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7");

    expect(navigate).not.toHaveBeenCalled();
  });

  it("does not reload for another error", async () => {
    const target = router(() => new Error("the page module threw"));
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7");

    expect(navigate).not.toHaveBeenCalled();
  });

  it("does not reload when storage is blocked, as nothing would stop a loop", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const target = router();
    const navigate = vi.fn();
    reloadOnStaleRoute(target, { navigate });

    await open(target, "/lazy/7");

    expect(navigate).not.toHaveBeenCalled();
  });

  it("returns a function that removes its hooks", async () => {
    const target = router();
    const navigate = vi.fn();
    const stop = reloadOnStaleRoute(target, { navigate });

    stop();
    await open(target, "/lazy/7");

    expect(navigate).not.toHaveBeenCalled();
  });
});
