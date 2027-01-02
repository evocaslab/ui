import { describe, expect, it } from "vitest";

import { queryStatus } from "../src/pages";

describe("queryStatus", () => {
  it.each([
    [true, false, false, "loading"],
    [true, false, true, "loading"],
    [false, false, true, "empty"],
    [false, false, false, "ready"],
    [true, true, false, "error"],
    [false, true, true, "error"],
  ] as const)("pending %s, failed %s, empty %s is %s", (pending, failed, empty, status) => {
    expect(queryStatus(pending, failed, empty)).toBe(status);
  });

  it("keeps good data on screen when a refresh fails or is pending", () => {
    expect(queryStatus(false, true, { hasData: true })).toBe("ready");
    expect(queryStatus(true, true, { hasData: true })).toBe("ready");
    expect(queryStatus(true, false, { hasData: true })).toBe("ready");
    expect(queryStatus(false, true, { empty: false })).toBe("error");
  });
});
