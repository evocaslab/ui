import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import { defineComponent, h, ref } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, queryFromUrl, queryToUrl, useList, type List } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
}

const definition = defineList<Row>({
  id: "test.multisort",
  rowId: (row) => row.id,
  columns: [
    { key: "id", label: "Id", sortable: true },
    { key: "name", label: "Name", sortable: true },
    { key: "note", label: "Note" },
  ],
  defaultSort: { key: "id", direction: "asc" },
});

async function setup(url: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push(url);
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([]), total: ref(0), error: ref<unknown>(null) });
      return () => h("div");
    },
  });
  mountAttached(Host, { global: { plugins: [router] } });
  await flushPromises();
  return { list, router };
}

afterEach(cleanup);

describe("multi-level sort", () => {
  it("reads and writes several levels in the URL, dropping unknown and repeated columns", () => {
    const query = queryFromUrl(definition, { sort: "name,-id,note,name,nope" });
    expect(query.sort).toEqual({ key: "name", direction: "asc" });
    expect(query.then).toEqual([{ key: "id", direction: "desc" }]);
    expect(queryToUrl(definition, query).sort).toBe("name,-id");
  });

  it("keeps a single-level URL unchanged", () => {
    const query = queryFromUrl(definition, { sort: "-name" });
    expect(query.then).toBeUndefined();
    expect(queryToUrl(definition, query).sort).toBe("-name");
  });

  it("addSort appends a level, flips it, then drops it", async () => {
    const { list } = await setup("/");
    list.addSort("name");
    expect(list.query.sort).toEqual({ key: "id", direction: "asc" });
    expect(list.query.then).toEqual([{ key: "name", direction: "asc" }]);
    list.addSort("name");
    expect(list.query.then).toEqual([{ key: "name", direction: "desc" }]);
    list.addSort("name");
    expect(list.query.then).toBeUndefined();
    list.addSort("note");
    expect(list.query.then).toBeUndefined();
  });

  it("a plain click on a header goes back to one level", async () => {
    const { list } = await setup("/?sort=name,-id");
    expect(list.query.then).toEqual([{ key: "id", direction: "desc" }]);
    list.toggleSort("name");
    expect(list.query.sort).toEqual({ key: "name", direction: "desc" });
    expect(list.query.then).toBeUndefined();
  });

  it("a saved view keeps the levels", async () => {
    const { list } = await setup("/?sort=name,-id");
    list.views.save("Two levels", list.query);
    list.query.sort = null;
    list.query.then = undefined;
    list.applyView("Two levels");
    expect(list.query.then).toEqual([{ key: "id", direction: "desc" }]);
  });
});
