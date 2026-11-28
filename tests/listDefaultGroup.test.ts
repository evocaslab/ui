import { describe, expect, it } from "vitest";

import { defineList, emptyQuery, queryFromUrl, queryToUrl } from "../src";

// B-261126-list-default-group: a default grouping when the URL names none, and `group=none` to turn it off.

interface Task {
  id: string;
  status: string;
  area: string;
}

const columns = [
  { key: "status", label: "Status" },
  { key: "area", label: "Area" },
];
const plain = defineList<Task>({ id: "test.group.plain", rowId: (row) => row.id, columns, groupBy: ["status", "area"] });
const grouped = defineList<Task>({ ...plain, id: "test.group.default", defaultGroup: "status" });

describe("default grouping", () => {
  it("groups by the default when the URL names none, and writes nothing for it", () => {
    const query = queryFromUrl(grouped, {});
    expect(query.group).toBe("status");
    expect(queryToUrl(grouped, query)).toEqual({});
    expect(emptyQuery(grouped).group).toBe("status");
  });

  it("choosing no groups writes `group=none`, which reads back as no groups", () => {
    expect(queryToUrl(grouped, { ...emptyQuery(grouped), group: undefined })).toEqual({ group: "none" });
    expect(queryFromUrl(grouped, { group: "none" }).group).toBeUndefined();
  });

  it("another column is written; an unknown one falls back to the default", () => {
    expect(queryToUrl(grouped, queryFromUrl(grouped, { group: "area" }))).toEqual({ group: "area" });
    expect(queryFromUrl(grouped, { group: "nope" }).group).toBe("status");
  });

  it("without `defaultGroup` nothing changes: absent is no groups, and `none` is never written", () => {
    expect(queryFromUrl(plain, {}).group).toBeUndefined();
    expect(queryFromUrl(plain, { group: "none" }).group).toBeUndefined();
    expect(queryToUrl(plain, { ...emptyQuery(plain), group: undefined })).toEqual({});
    expect(queryToUrl(plain, queryFromUrl(plain, { group: "area" }))).toEqual({ group: "area" });
  });
});
