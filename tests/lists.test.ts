import { mount, flushPromises } from "@vue/test-utils";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter, type LocationQuery } from "vue-router";
import { describe, expect, it } from "vitest";

import { pageCount, pageOffset, useUrlState } from "../src";

describe("paging", () => {
  it("counts pages from 1 and never reports fewer than one", () => {
    expect(pageOffset(1, 25)).toBe(0);
    expect(pageOffset(3, 25)).toBe(50);
    expect(pageCount(0, 25)).toBe(1);
    expect(pageCount(25, 25)).toBe(1);
    expect(pageCount(26, 25)).toBe(2);
  });
});

interface State {
  page: number;
  q: string;
}

const fromQuery = (query: LocationQuery): State => ({
  page: Number(query.page ?? 1),
  q: typeof query.q === "string" ? query.q : "",
});
const toQuery = (state: State): Record<string, string> => ({
  ...(state.page > 1 ? { page: String(state.page) } : {}),
  ...(state.q === "" ? {} : { q: state.q }),
});

async function setup(initial: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(initial);
  let state!: State;
  const Host = defineComponent({
    setup() {
      state = useUrlState(fromQuery, toQuery, ["q"]);
      return () => h("div");
    },
  });
  mount(Host, { global: { plugins: [router] } });
  return { router, state };
}

describe("useUrlState", () => {
  it("reads the state from the URL", async () => {
    const { state } = await setup("/?page=3&q=abc");
    expect(state).toEqual({ page: 3, q: "abc" });
  });

  it("writes changes to the query without defaults", async () => {
    const { router, state } = await setup("/");
    state.q = "x";
    await flushPromises();
    expect(router.currentRoute.value.query).toEqual({ q: "x" });
  });

  it("goes back to page 1 when a filter changes", async () => {
    const { router, state } = await setup("/?page=4");
    state.q = "y";
    await flushPromises();
    expect(state.page).toBe(1);
    expect(router.currentRoute.value.query).toEqual({ q: "y" });
  });

  it("follows Back/Forward without resetting the page", async () => {
    const { router, state } = await setup("/?page=2");
    await router.push("/?page=5&q=z");
    await flushPromises();
    expect(state).toEqual({ page: 5, q: "z" });
  });
});
