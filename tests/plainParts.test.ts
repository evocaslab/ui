// A component the catalog does not list under `requires.vuetify` is "plain": it mounts in an app with no Vuetify. Each
// one is mounted alone here, with no plugin but the router when the catalog says it needs vue-router, and with the
// props a live demo example gives it. A Vuetify tag or composable the source scan (demo/catalogFacts.ts) missed fails
// this test.
import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Component } from "vue";
import { createMemoryHistory, createRouter, type Router } from "vue-router";

import { requiresOf } from "../demo/catalogFacts";
import { library } from "../demo/library";
import { pages } from "../demo/registry";
import { cleanup, mountAttached, vuetify } from "./helpers";

const examples = import.meta.glob<{ default: Component }>("../demo/examples/*.vue", { eager: true });
const components = Object.entries(library as Record<string, unknown>).filter(
  ([, value]) => (value as { __file?: string }).__file?.endsWith(".vue") === true,
) as [string, Component][];
const plain = components.filter(([name]) => !requiresOf(name).includes("vuetify"));

const newRouter = async (): Promise<Router> => {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:rest(.*)*", component: { render: () => null } }] });
  await router.push("/");
  return router;
};

// The props of the first rendering of each plain component in the demo examples (those run with Vuetify). A part no
// example renders at once and that calls its props as soon as it appears gets them here.
const given = new Map<string, Record<string, unknown>>([
  [
    "UiTotpEnrol",
    {
      start: () => Promise.resolve({ qrSvg: "<svg></svg>", secret: "ABCD" }),
      confirm: () => Promise.resolve(),
      errorText: String,
    },
  ],
]);

beforeAll(async () => {
  for (const file of pages.flatMap((page) => page.examples)) {
    const example = examples[`../demo/examples/${file}`];
    if (example === undefined) continue;
    const wrapper = mountAttached(example.default, { global: { plugins: [vuetify(), await newRouter()] } });
    await flushPromises();
    for (const [name, component] of plain) {
      if (given.has(name)) continue;
      const found = wrapper.findComponent(component);
      if (found.exists()) given.set(name, { ...(found.props() as Record<string, unknown>) });
    }
    cleanup();
  }
}, 120_000);

afterEach(() => {
  cleanup();
});

describe("plain components mount without Vuetify", () => {
  it("covers most of the catalog, and the examples give props to nearly all of it", () => {
    expect(plain.length).toBeGreaterThan(100);
    expect(given.size).toBeGreaterThan(plain.length * 0.7);
  });

  it.each(plain)("%s", async (name, component) => {
    const warnings: string[] = [];
    const router = requiresOf(name).includes("vue-router") ? [await newRouter()] : [];
    const wrapper = mount(component, {
      props: given.get(name) ?? {},
      attachTo: document.body,
      global: { plugins: router, config: { warnHandler: (message: string) => warnings.push(message) } },
    });
    await flushPromises();
    wrapper.unmount();
    // A missing prop or injection is the test's own doing; an unresolved `v-` tag or a Vuetify composable is not.
    expect(warnings.filter((message) => /component: (v-|V[A-Z]|Router)|vuetify/i.test(message))).toEqual([]);
  });
});
