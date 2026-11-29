import { describe, expect, it } from "vitest";

import { decodeLocation, decodeStartPage, encodeLocation, encodeStartPage } from "../src";

describe("encodeLocation", () => {
  it("gives an equal string for equal state, whatever the key order", () => {
    const keys = ["view", "tab"];
    expect(encodeLocation("orders", { view: "board", tab: "open" }, keys)).toBe("orders?tab=open&view=board");
    expect(encodeLocation("orders", { tab: "open", view: "board" }, ["tab", "view"])).toBe("orders?tab=open&view=board");
  });

  it("drops keys outside the allow-list and non-scalar values", () => {
    expect(encodeLocation("orders", { view: "board", q: "secret", ids: ["1", "2"], tab: { a: 1 } }, ["view", "ids", "tab"])).toBe("orders?view=board");
    expect(encodeLocation("orders", undefined, ["view"])).toBe("orders");
  });
});

describe("decodeLocation", () => {
  it("reads back only the allow-listed keys", () => {
    expect(decodeLocation("orders?q=x&view=board", ["view"])).toEqual({ id: "orders", query: { view: "board" } });
    expect(decodeLocation("orders")).toEqual({ id: "orders", query: {} });
  });

  it("returns null for nothing stored or an empty id", () => {
    expect(decodeLocation(null)).toBeNull();
    expect(decodeLocation(undefined)).toBeNull();
    expect(decodeLocation("")).toBeNull();
    expect(decodeLocation("?view=board", ["view"])).toBeNull();
  });

  it("round-trips with encodeLocation", () => {
    const stored = encodeLocation("orders", { view: "board" }, ["view"]);
    expect(decodeLocation(stored, ["view"])).toEqual({ id: "orders", query: { view: "board" } });
  });
});

describe("start page names", () => {
  it("are the same functions", () => {
    expect(encodeStartPage).toBe(encodeLocation);
    expect(decodeStartPage).toBe(decodeLocation);
  });
});
