// The demo of `defineRecord`: one definition gives the list, the facts below it and the edit in both, over `serverList`.
import { flushPromises, type DOMWrapper, type VueWrapper } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { createMemoryHistory, createRouter } from "vue-router";

import RecordExample from "../demo/examples/RecordExample.vue";
import { cleanup, mountAttached } from "./helpers";

async function open(): Promise<VueWrapper> {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/");
  const wrapper = mountAttached(RecordExample, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

/** What `get` answers with. */
type Found = Omit<DOMWrapper<Element>, "exists">;

const fact = (wrapper: VueWrapper): Found => wrapper.get('[data-fact="status"]');
/** The status cell of "Garden chairs" in the list. */
function cell(wrapper: VueWrapper): Found {
  const found = wrapper
    .findAll(".ui-list__editcell")
    .find(({ element }) => element.closest("[data-fact]") === null && element.querySelector('[aria-label*="Status"][aria-label*="Garden chairs"], select') !== null);
  if (found === undefined) throw new Error("no status cell in the list");
  return found;
}

async function choose(place: () => Found, value: string): Promise<void> {
  await place().get("[data-cell-edit]").trigger("click");
  await place().get("select").setValue(value);
  await place().get("select").trigger("keydown", { key: "Enter" });
  await flushPromises();
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("the demo of a record described once", () => {
  it("edits in the list and in the facts, and each shows what the other saved", async () => {
    const wrapper = await open();
    expect(cell(wrapper).text()).toContain("New");
    expect(fact(wrapper).text()).toContain("New");

    await choose(() => cell(wrapper), "packing");
    expect(cell(wrapper).text()).toContain("Packing");
    expect(fact(wrapper).text()).toContain("Packing");

    await choose(() => fact(wrapper), "late");
    expect(fact(wrapper).text()).toContain("Late");
    expect(cell(wrapper).text()).toContain("Late");
  });
});
