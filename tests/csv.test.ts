import { flushPromises } from "@vue/test-utils";
import axe from "axe-core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h, ref, type Component } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { defineList, rowsForTarget, toCsv, UiListToolbar, useList, UserFacingError, type List, type ListQuery } from "../src";
import { axeOptions, cleanup, mountAttached } from "./helpers";

interface Row {
  id: string;
  name: string;
  note: string;
}

const columns = [
  { key: "name", label: "Name" },
  { key: "note", label: "Note" },
];

describe("toCsv", () => {
  it("starts with a BOM, uses CRLF and quotes every cell", () => {
    expect(toCsv(columns, [{ name: "A", note: "b" }])).toBe('﻿"Name","Note"\r\n"A","b"\r\n');
  });

  it("round-trips commas, quotes and newlines", () => {
    const csv = toCsv(columns, [{ name: 'He said "hi", ok', note: "line1\nline2" }]);
    expect(csv).toContain('"He said ""hi"", ok","line1\nline2"');
  });

  it("neutralises cells a spreadsheet would run as formulas", () => {
    const csv = toCsv(columns, [{ name: "=SUM(A1)", note: "@x" }, { name: "+1", note: "-1" }]);
    expect(csv).toContain(`"'=SUM(A1)","'@x"`);
    expect(csv).toContain(`"'+1","'-1"`);
  });

  it("is the header only for an empty list and keeps unicode", () => {
    expect(toCsv(columns, [])).toBe('﻿"Name","Note"\r\n');
    expect(toCsv(columns, [{ name: "Київ ✓", note: "" }])).toContain('"Київ ✓",""');
  });
});

const definition = defineList<Row>({
  id: "test.csv",
  rowId: (row) => row.id,
  columns: [
    { key: "name", label: "Name", pinned: true },
    { key: "note", label: "Note" },
  ],
});
const all: Row[] = [
  { id: "1", name: "A", note: "x" },
  { id: "2", name: "B", note: "y" },
  { id: "3", name: "C", note: "z" },
];

describe("rowsForTarget", () => {
  it("narrows to ids, drops the unticked of all matching, keeps everything without a selection", () => {
    expect(rowsForTarget(definition, all, { mode: "ids", ids: ["2"] }).map((row) => row.id)).toEqual(["2"]);
    expect(
      rowsForTarget(definition, all, { mode: "matching", query: {} as ListQuery, excluded: ["1"] }).map((row) => row.id),
    ).toEqual(["2", "3"]);
    expect(rowsForTarget(definition, all, null)).toHaveLength(3);
  });
});

async function setup(fetchAll?: (query: ListQuery) => Promise<readonly Row[]>) {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
  await router.push("/?q=a");
  localStorage.clear();
  let list!: List<Row>;
  const Host = defineComponent({
    setup() {
      list = useList(definition, { rows: ref([all[0] as Row]), total: ref(3), error: ref<unknown>(null), ...(fetchAll === undefined ? {} : { fetchAll }) });
      return () => h(UiListToolbar as Component, { list });
    },
  });
  return { wrapper: mountAttached(Host, { global: { plugins: [router] } }), list };
}

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("Export CSV button", () => {
  it("is absent without fetchAll", async () => {
    const { wrapper } = await setup();
    expect(wrapper.find("[data-export-csv]").exists()).toBe(false);
  });

  it("calls fetchAll with the current query, shows busy, downloads every row, and passes axe", async () => {
    let finish!: (rows: Row[]) => void;
    const fetchAll = vi.fn(() => new Promise<Row[]>((resolve) => (finish = resolve)));
    const blobs: Blob[] = [];
    URL.createObjectURL = vi.fn((blob: Blob) => (blobs.push(blob), "blob:x"));
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const { wrapper } = await setup(fetchAll);
    await wrapper.find("[data-export-csv]").trigger("click");
    expect(fetchAll).toHaveBeenCalledWith(expect.objectContaining({ q: "a" }));
    expect(wrapper.find("[data-export-csv]").attributes("aria-busy")).toBe("true");
    finish(all);
    await flushPromises();
    expect(wrapper.find("[data-export-csv]").attributes("aria-busy")).toBe("false");
    const csv = await blobs[0]?.text();
    expect(csv).toContain('"A","x"');
    expect(csv).toContain('"C","z"');
    const results = await axe.run(wrapper.element as HTMLElement, axeOptions);
    expect(results.violations).toEqual([]);
  });

  it("reports an error with the app's user-facing cause", async () => {
    const { wrapper } = await setup(() => Promise.reject(new UserFacingError("offline")));
    await wrapper.find("[data-export-csv]").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-export-error]").text()).toContain("offline");
  });
});
