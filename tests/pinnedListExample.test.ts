// A whole list page (search, filters, saved views, rows, pager) is one component and one list call in the demo.
import { flushPromises } from "@vue/test-utils";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import PinnedListExample from "../demo/examples/PinnedListExample.vue";
import { cleanup, mountAttached, vuetify } from "./helpers";

afterEach(cleanup);

describe("the demo list page", () => {
  it("takes one UiPageList and one list call for search, filters, saved views, rows and pager", async () => {
    const source = readFileSync(resolve(process.cwd(), "demo/examples/PinnedListExample.vue"), "utf8");
    expect(source.match(/\buse(?:Client|Server)?List\(/gu)).toHaveLength(1);
    expect(source.match(/<UiPageList\b/gu)).toHaveLength(1);
    expect(source).not.toMatch(/\bUiList(?:Toolbar|View|Pager|Paging)\b/u);

    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const wrapper = mountAttached(PinnedListExample, { global: { plugins: [router, vuetify()] } });
    await flushPromises();
    for (const part of ["input[type=search]", "[data-testid=filters-button]", '[data-group="views"] .ui-views', ".ui-pager"]) {
      expect(wrapper.find(part).exists(), part).toBe(true);
    }
    expect(wrapper.findAll("tbody tr")).toHaveLength(10);
  });
});
