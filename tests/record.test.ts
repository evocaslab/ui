// `defineRecord`: the fields of a thing described once give the columns, filters and sorts of its list.
import { flushPromises } from "@vue/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import { defineComponent, h } from "vue";
import { createMemoryHistory, createRouter } from "vue-router";

import { applyListQuery, defineRecord, emptyQuery, UiListView, useClientList, type List, type ListColumn } from "../src";
import { cleanup, mountAttached } from "./helpers";

interface Parcel {
  id: string;
  name: string;
  status: "new" | "sent";
  due: string | null;
  weight: number;
  tags: string[];
  place: { id: string; name: string };
}

const parcels: Parcel[] = [
  { id: "1", name: "Lamps", status: "new", due: "2026-03-05", weight: 1200, tags: ["glass", "gift"], place: { id: "7", name: "Lviv" } },
  { id: "2", name: "Chairs", status: "sent", due: null, weight: 90, tags: [], place: { id: "12", name: "Kyiv" } },
];
const [lamps, chairs] = parcels as [Parcel, Parcel];

const save = vi.fn((row: Parcel, value: string) => {
  row.name = value;
  return Promise.resolve();
});
let language = "en-GB";
const record = defineRecord({
  id: "test.parcels",
  rowId: (row: Parcel) => row.id,
  title: "name",
  locale: () => language,
  defaultSort: { key: "weight", direction: "asc" },
  sorts: [{ key: "urgent", label: "Most urgent" }],
  searchIn: ["name"],
  fields: {
    status: { label: () => (language === "uk" ? "Стан" : "Status"), options: [{ value: "new", label: "New" }, { value: "sent", label: "Sent" }], filter: "multi", edit: { kind: "enum", save: () => Promise.resolve() } },
    name: { label: "Parcel", sort: true, edit: { kind: "text", save } },
    due: { label: "Due", kind: "date", sort: true, filter: "date-range" },
    weight: { label: "Weight", kind: "count", sort: true },
    tags: { label: "Tags", kind: "tags", filter: { kind: "multi", options: [{ value: "glass", label: "Glass" }] } },
    place: { label: "Place", value: (row) => row.place.id, text: (row) => row.place.name },
  },
});

function column(key: string): ListColumn<Parcel> {
  const found = record.columns.find((candidate) => candidate.key === key);
  if (found === undefined) throw new Error(`no column ${key}`);
  return found;
}

afterEach(() => {
  language = "en-GB";
  cleanup();
});

describe("defineRecord", () => {
  it("makes a column of every field, the title first and pinned", () => {
    expect(record.columns.map(({ key }) => key)).toEqual(["name", "status", "due", "weight", "tags", "place"]);
    expect(record.columns.filter(({ pinned }) => pinned).map(({ key }) => key)).toEqual(["name"]);
    expect(record.columns.filter(({ sortable }) => sortable).map(({ key }) => key)).toEqual(["name", "due", "weight"]);
    expect(record.sortKeys).toEqual(["name", "due", "weight", "urgent"]);
  });

  it("shows a value by its kind and its options, and nothing for an empty one", () => {
    const shown = (row: Parcel): (string | undefined)[] => ["status", "due", "weight", "tags", "place"].map((key) => column(key).value?.(row));
    expect(shown(lamps)).toEqual(["New", "5 Mar 2026", "1,200", "glass, gift", "Lviv"]);
    expect(shown(chairs)).toEqual(["Sent", "", "90", "", "Kyiv"]);
    expect([column("due").align, column("weight").align, column("status").align]).toEqual(["end", "end", undefined]);
  });

  it("sorts and filters by the value, not by the text", () => {
    expect(column("weight").sortValue?.(lamps)).toBe(1200);
    expect(column("due").sortValue?.(lamps)).toBe("2026-03-05");
    expect(column("place").filterValue?.(lamps)).toEqual(["7"]);
    expect(column("tags").filterValue?.(lamps)).toEqual(["glass", "gift"]);
  });

  it("makes a filter of every field that has one, with the field's label and options", () => {
    expect(record.filters.map(({ key, kind, label }) => [key, kind, label])).toEqual([
      ["status", "multi", "Status"],
      ["due", "date-range", "Due"],
      ["tags", "multi", "Tags"],
    ]);
    expect(record.filters[0]?.options).toBe(record.fields.status.options);
  });

  it("reads label and locale functions again after a language switch", () => {
    language = "uk";
    expect(record.filters[0]?.label).toBe("Стан");
    expect(column("status").labelText?.()).toBe("Стан");
    expect(column("due").value?.(lamps)).toContain("бер");
  });

  it("gives an edit the field's options and its current value", () => {
    const { edit } = column("status");
    expect(edit?.kind === "enum" ? edit.options.map(({ value }) => value) : []).toEqual(["new", "sent"]);
    expect(edit?.value?.(lamps)).toBe("new");
  });

  it("throws for a choice that has no options", () => {
    const wrong = (field: object) => () => defineRecord({ id: "x", rowId: (row: Parcel) => row.id, title: "name", fields: { name: { label: "Name", ...field } } });
    expect(wrong({ filter: "select" })).toThrow('the select filter of "name" needs options');
    expect(wrong({ edit: { kind: "enum", save } })).toThrow('the edit of "name" needs a list of options');
  });

  it("is a list definition: rows in memory are filtered and drawn from it", async () => {
    expect(applyListQuery(parcels, record, { ...emptyQuery(record), filters: { status: ["sent"] } }).rows).toEqual([chairs]);
    let list: List<Parcel> | undefined;
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: { render: () => null } }] });
    await router.push("/");
    const wrapper = mountAttached(
      defineComponent({
        setup() {
          const own = useClientList(record, parcels);
          list = own;
          return () => h(UiListView as object, { list: own, label: "Parcels" });
        },
      }),
      { global: { plugins: [router] } },
    );
    await flushPromises();
    expect(list?.rows.value.map(({ id }) => id)).toEqual(["2", "1"]);
    expect(wrapper.text()).toContain("5 Mar 2026");
  });
});
