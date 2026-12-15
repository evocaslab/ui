// Mount-level axe sweep: every live example of every demo page (default state and the variants the examples show) is
// mounted and must have no serious or critical axe violation. The examples cover every runtime export
// (tests/demo.test.ts), so a new component is swept as soon as it has its demo page.
import { flushPromises } from "@vue/test-utils";
import type { Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";
import { afterEach, describe, expect, it } from "vitest";

import { pages } from "../demo/registry";
import { cleanup, mountAttached, runAxe, settleAxe, vuetify } from "./helpers";

// Eager: the examples are compiled and imported while the file loads, not inside the first case's time limit.
const examples = import.meta.glob<{ default: Component }>("../demo/examples/*.vue", { eager: true });

afterEach(async () => {
  await settleAxe();
  cleanup();
});

const cases = pages.flatMap((page) => page.examples.map((file) => ({ slug: page.slug, file })));

describe("axe sweep over every demo example", () => {
  it("finds every example file", () => {
    for (const { file } of cases) expect(examples[`../demo/examples/${file}`], file).toBeDefined();
  });

  it.each(cases)("$slug / $file has no serious or critical violation", async ({ file }) => {
    const example = examples[`../demo/examples/${file}`];
    if (example === undefined) throw new Error(`no example ${file}`);
    // The list examples keep their state in the URL, so they need a router; the others ignore it.
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/:rest(.*)*", component: { render: () => null } }] });
    await router.push("/");
    const wrapper = mountAttached(example.default, { global: { plugins: [vuetify(), router] } });
    await flushPromises();
    const result = await runAxe(wrapper.element.parentElement ?? document.body);
    const serious = result.violations.filter((violation) => violation.impact === "serious" || violation.impact === "critical");
    expect(serious.map((violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(" ")).join(", ")}`)).toEqual([]);
  });
});
